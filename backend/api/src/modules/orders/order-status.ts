import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { eq, and, inArray, isNull } from 'drizzle-orm';
import { db } from '../../database';
import {
  orders,
  orderItems,
  orderStatusHistory,
  inventoryLogs,
  productVariants,
} from '../../database/schema';
import {
  CUSTOMER_CANCEL_NOTE,
  customerCanCancelOrder,
  defaultOrderStatusNote,
  orderStatusHoldsStock,
} from '@ruvlora/shared';
import type {
  AdminOrderBulkResult,
  AdminOrderBulkStatus,
  OrderStatus,
  UpdateOrderStatusDto,
} from '@ruvlora/shared';
import { type Tx } from './orders.sql';

const logger = new Logger('OrdersRepository');

const statusName = (status: OrderStatus) => status.charAt(0).toUpperCase() + status.slice(1);

export type BulkOutcome = { done: string } | { skipped: string };

export async function transitionOrderStatusAtomic(
  orderId: string,
  dto: UpdateOrderStatusDto,
  adminUserId: string,
  validateTransition: (fromStatus: string, toStatus: string) => void,
) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');

    if (!order) {
      throw new NotFoundException(`Order not found: ${orderId}`);
    }
    if (order.deletedAt) {
      throw new ConflictException('This order is in the trash. Restore it before changing it.');
    }

    validateTransition(order.status, dto.status);

    const restockedItemsCount = await applyStatusChangeInTx(
      tx,
      order,
      dto.status,
      dto.note ?? defaultOrderStatusNote(dto.status),
      adminUserId,
      dto.courierNotes,
    );

    logger.log(
      `Order ${order.orderNumber} transitioned ${order.status} -> ${dto.status} by admin ${adminUserId} (restocked: ${restockedItemsCount})`,
    );

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      fromStatus: order.status,
      toStatus: dto.status,
      restockedItemsCount,
    };
  });
}

/**
 * Move several orders to one status. Each order is its own transaction, so an order that
 * cannot change (in trash, already there, not enough stock) is skipped with the reason.
 */
export async function bulkTransitionOrderStatus(
  input: AdminOrderBulkStatus,
  adminUserId: string,
): Promise<AdminOrderBulkResult> {
  const result: AdminOrderBulkResult = { done: [], skipped: [] };
  const note = input.note ?? defaultOrderStatusNote(input.status);
  for (const orderId of input.ids) {
    let orderNumber: string | null = null;
    try {
      const outcome = await db.transaction(async (tx): Promise<BulkOutcome> => {
        const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
        if (!order) return { skipped: 'Order not found' };
        orderNumber = order.orderNumber;
        if (order.deletedAt) return { skipped: `${order.orderNumber} is in the trash` };
        if (order.status === input.status) {
          return { skipped: `${order.orderNumber} is already ${statusName(input.status)}` };
        }
        await applyStatusChangeInTx(tx, order, input.status, note, adminUserId);
        return { done: order.orderNumber };
      });
      if ('done' in outcome) result.done.push({ id: orderId, orderNumber: outcome.done });
      else result.skipped.push({ id: orderId, reason: outcome.skipped });
    } catch (error) {
      const message = error instanceof ConflictException ? error.message : 'Could not update';
      result.skipped.push({
        id: orderId,
        reason: orderNumber ? `${orderNumber}: ${message}` : message,
      });
      if (!(error instanceof ConflictException)) {
        logger.error(`Bulk status change failed for order ${orderId}`, error as Error);
      }
    }
  }
  logger.log(
    `Bulk status -> ${input.status}: ${result.done.length} done, ${result.skipped.length} skipped by admin ${adminUserId}`,
  );
  return result;
}

/**
 * Sets the status and writes history. Stock follows the status (owner decision 2026-12-08):
 * moving into Cancelled/Returned puts every item back; moving out of them takes the items
 * again and refuses (409) when any variant is short. Variants are locked FOR UPDATE and each
 * item gets an inventory log. Caller holds the order lock.
 */
export async function applyStatusChangeInTx(
  tx: Tx,
  order: { id: string; orderNumber: string; status: string },
  toStatus: string,
  note: string,
  adminUserId: string | null,
  courierNotes?: string | null,
): Promise<number> {
  let restockedItemsCount = 0;
  const heldStock = orderStatusHoldsStock(order.status);
  const holdsStock = orderStatusHoldsStock(toStatus);

  if (heldStock !== holdsStock) {
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));

    if (items.length > 0) {
      const variantIds = items.map((item) => item.variantId);
      const lockedVariants = await tx
        .select()
        .from(productVariants)
        .where(inArray(productVariants.id, variantIds))
        .for('update');

      const variantMap = new Map(lockedVariants.map((v) => [v.id, v]));

      if (holdsStock) {
        // Reopening a cancelled/returned order: every item must be in stock before any write.
        const needed = new Map<string, { quantity: number; name: string }>();
        for (const item of items) {
          const entry = needed.get(item.variantId);
          needed.set(item.variantId, {
            quantity: (entry?.quantity ?? 0) + item.quantity,
            name: `${item.productName} (${item.variantVolumeMl}ml)`,
          });
        }
        for (const [variantId, { quantity, name }] of needed) {
          const variant = variantMap.get(variantId);
          if (variant && variant.stockQuantity < quantity) {
            throw new ConflictException(
              `Not enough stock for "${name}": needs ${quantity}, only ${variant.stockQuantity} left.`,
            );
          }
        }
      }

      const changeType = holdsStock
        ? 'order_reopened_reserve'
        : toStatus === 'cancelled'
          ? 'order_cancelled_restock'
          : 'order_returned_restock';

      for (const item of items) {
        const variant = variantMap.get(item.variantId);
        if (!variant) {
          continue;
        }

        const quantityChange = holdsStock ? -item.quantity : item.quantity;
        const previousStock = variant.stockQuantity;
        const newStock = previousStock + quantityChange;
        variant.stockQuantity = newStock;

        await tx
          .update(productVariants)
          .set({ stockQuantity: newStock, updatedAt: new Date() })
          .where(eq(productVariants.id, variant.id));

        await tx.insert(inventoryLogs).values({
          variantId: variant.id,
          changeType,
          quantityChange,
          previousStock,
          newStock,
          referenceId: order.id,
          note: `Order ${order.orderNumber} ${order.status} -> ${toStatus}: ${note}`,
        });

        if (!holdsStock) restockedItemsCount += 1;
      }
    }
  }

  await tx
    .update(orders)
    .set({
      status: toStatus,
      ...(toStatus === 'cancelled' ? { cancelReason: note } : {}),
      ...(courierNotes !== undefined ? { courierNotes } : {}),
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id));

  await tx.insert(orderStatusHistory).values({
    orderId: order.id,
    fromStatus: order.status,
    toStatus,
    changedByAdminId: adminUserId,
    note,
  });

  return restockedItemsCount;
}

/**
 * A signed-in customer cancels an order they placed. The order row is locked first, so a staff
 * confirmation and this cancel cannot both win: only a still-pending order is cancelled.
 * Someone else's order, a trashed one or an unknown number all look the same (404).
 */
export async function cancelOrderPlacedBy(profileId: string, orderNumber: string, reason?: string) {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(
        and(
          eq(orders.orderNumber, orderNumber),
          eq(orders.placedByProfileId, profileId),
          isNull(orders.deletedAt),
        ),
      )
      .for('update');

    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found.' });
    }
    if (!customerCanCancelOrder(order.status)) {
      throw new ConflictException({
        code: 'ORDER_NOT_CANCELLABLE',
        message:
          'This order has already been confirmed, so it can no longer be cancelled online. Please call us for help.',
      });
    }

    const note = reason ? `${CUSTOMER_CANCEL_NOTE}: ${reason}` : CUSTOMER_CANCEL_NOTE;
    await applyStatusChangeInTx(tx, order, 'cancelled', note, null);
    logger.log(`Order ${order.orderNumber} cancelled by customer ${profileId}`);
    return { orderNumber: order.orderNumber, status: 'cancelled' as const };
  });
}
