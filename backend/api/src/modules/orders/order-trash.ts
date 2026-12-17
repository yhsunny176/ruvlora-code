import { Logger } from '@nestjs/common';
import { eq, and, inArray, isNotNull } from 'drizzle-orm';
import { db } from '../../database';
import { orders, orderStatusHistory } from '../../database/schema';
import type { AdminOrderBulkResult } from '@ruvlora/shared';
import { type BulkOutcome, applyStatusChangeInTx } from './order-status';

const logger = new Logger('OrdersRepository');

/** Orders whose items are still taken from stock (cancelled when moved to trash). */
const ACTIVE_STOCK_STATUSES: ReadonlySet<string> = new Set([
  'pending',
  'confirmed',
  'processing',
  'shipped',
]);
const TRASH_NOTE = 'Moved to trash';

/**
 * Move orders to the trash (owner decision 2026-12-01): an order still holding stock
 * (pending/confirmed/shipped) is cancelled and restocked first. Each order is its own
 * transaction, so one failure does not block the others.
 */
export async function trashOrders(
  ids: readonly string[],
  adminUserId: string,
): Promise<AdminOrderBulkResult> {
  const result: AdminOrderBulkResult = { done: [], skipped: [] };
  for (const orderId of ids) {
    const outcome = await db.transaction(async (tx): Promise<BulkOutcome> => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
      if (!order) return { skipped: 'Order not found' };
      if (order.deletedAt) return { skipped: 'Already in trash' };

      let status = order.status;
      if (ACTIVE_STOCK_STATUSES.has(order.status)) {
        await applyStatusChangeInTx(tx, order, 'cancelled', TRASH_NOTE, adminUserId);
        status = 'cancelled';
      }

      await tx
        .update(orders)
        .set({ deletedAt: new Date(), deletedByAdminId: adminUserId, updatedAt: new Date() })
        .where(eq(orders.id, order.id));
      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        fromStatus: status,
        toStatus: status,
        changedByAdminId: adminUserId,
        note: TRASH_NOTE,
      });
      return { done: order.orderNumber };
    });
    if ('done' in outcome) result.done.push({ id: orderId, orderNumber: outcome.done });
    else result.skipped.push({ id: orderId, reason: outcome.skipped });
  }
  logger.log(`Moved ${result.done.length} order(s) to trash by admin ${adminUserId}`);
  return result;
}

/** Take orders out of the trash. Their status is kept (trashed active orders are Cancelled). */
export async function restoreOrders(
  ids: readonly string[],
  adminUserId: string,
): Promise<AdminOrderBulkResult> {
  const result: AdminOrderBulkResult = { done: [], skipped: [] };
  for (const orderId of ids) {
    const outcome = await db.transaction(async (tx): Promise<BulkOutcome> => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
      if (!order) return { skipped: 'Order not found' };
      if (!order.deletedAt) return { skipped: 'Not in trash' };
      await tx
        .update(orders)
        .set({ deletedAt: null, deletedByAdminId: null, updatedAt: new Date() })
        .where(eq(orders.id, order.id));
      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        fromStatus: order.status,
        toStatus: order.status,
        changedByAdminId: adminUserId,
        note: 'Restored from trash',
      });
      return { done: order.orderNumber };
    });
    if ('done' in outcome) result.done.push({ id: orderId, orderNumber: outcome.done });
    else result.skipped.push({ id: orderId, reason: outcome.skipped });
  }
  return result;
}

/**
 * Permanently delete orders that are already in the trash (items and history cascade;
 * inventory logs stay as the stock audit trail). Others are skipped.
 */
export async function deleteOrdersPermanently(
  ids: readonly string[],
): Promise<AdminOrderBulkResult> {
  if (ids.length === 0) return { done: [], skipped: [] };
  const removed = await db
    .delete(orders)
    .where(and(inArray(orders.id, [...ids]), isNotNull(orders.deletedAt)))
    .returning({ id: orders.id, orderNumber: orders.orderNumber });
  const removedIds = new Set(removed.map((r) => r.id));
  logger.warn(`Permanently deleted ${removed.length} order(s) from trash`);
  return {
    done: removed,
    skipped: ids
      .filter((orderId) => !removedIds.has(orderId))
      .map((orderId) => ({ id: orderId, reason: 'Move it to trash first' })),
  };
}

/** Permanently delete everything in the trash. */
export async function emptyTrash(): Promise<{ deleted: number }> {
  const removed = await db
    .delete(orders)
    .where(isNotNull(orders.deletedAt))
    .returning({ id: orders.id });
  logger.warn(`Emptied trash: ${removed.length} order(s) permanently deleted`);
  return { deleted: removed.length };
}
