import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../../database';
import {
  addCustomerPhone,
  findCustomerIdByPhone,
  rememberCustomerAddress,
} from '../customers/customer-contacts';
import {
  orders,
  orderItems,
  orderStatusHistory,
  inventoryLogs,
  productVariants,
  products,
  customers,
  deliveryZones,
} from '../../database/schema';
import {
  buildOrderVariantLabel,
  computeNetVariantPrice,
  zoneKindForDistrict,
  zoneKindForZoneName,
} from '@ruvlora/shared';
import type { AdminOrderEditDetails, AdminOrderEditItems, AdminOrderNotes } from '@ruvlora/shared';
import { formatDhakaDateTime } from './dhaka-time';
import { giftUnitPrice, giftNote } from './order-placement';

/** Statuses in which products, discount and delivery charge can still be changed. */
const ITEM_EDITABLE_STATUSES: ReadonlySet<string> = new Set(['pending', 'confirmed', 'processing']);

/** Admin/courier notes only; no status history row (notes are not a status change). */
export async function updateOrderNotes(orderId: string, notes: AdminOrderNotes) {
  const [updated] = await db
    .update(orders)
    .set({ ...notes, updatedAt: new Date() })
    .where(eq(orders.id, orderId))
    .returning({
      id: orders.id,
      adminNotes: orders.adminNotes,
      courierNotes: orders.courierNotes,
    });

  if (!updated) {
    throw new NotFoundException(`Order not found: ${orderId}`);
  }
  return updated;
}

/**
 * Edit customer, delivery and notes (any status, not while in trash). A district moves the
 * order to that district's zone; the delivery charge follows only while Pending/Confirmed/Processing.
 */
export async function editOrderDetails(
  orderId: string,
  input: AdminOrderEditDetails,
  adminUserId: string,
) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    if (!order) throw new NotFoundException(`Order not found: ${orderId}`);
    if (order.deletedAt) {
      throw new ConflictException('This order is in the trash. Restore it before editing.');
    }

    const changes: Partial<typeof orders.$inferInsert> = {};
    const changed: string[] = [];
    const set = <K extends keyof typeof orders.$inferInsert>(
      key: K,
      value: (typeof orders.$inferInsert)[K] | undefined,
      label: string,
    ) => {
      if (value !== undefined && value !== order[key as keyof typeof order]) {
        changes[key] = value;
        changed.push(label);
      }
    };

    set('customerName', input.customerName, 'name');
    set('customerEmail', input.customerEmail, 'email');
    set('deliveryAddress', input.deliveryAddress, 'address');
    set('deliveryCity', input.deliveryCity, 'area');
    set('deliveryDistrict', input.deliveryDistrict, 'district');
    set('adminNotes', input.adminNotes, 'order note');
    set('courierNotes', input.courierNotes, 'courier note');

    if (input.orderDate) {
      const newDate = new Date(input.orderDate);
      if (newDate.getTime() !== new Date(order.createdAt).getTime()) {
        changes.createdAt = newDate;
        changed.push(
          `order date (${formatDhakaDateTime(new Date(order.createdAt))} -> ${formatDhakaDateTime(newDate)})`,
        );
      }
    }

    if (input.customerPhone && input.customerPhone !== order.customerPhone) {
      // Re-link the order to whoever owns the new number (any of their numbers); new = new customer.
      const ownerId = await findCustomerIdByPhone(tx, input.customerPhone);
      let customer: { id: string } | undefined = ownerId ? { id: ownerId } : undefined;
      if (!customer) {
        [customer] = await tx
          .insert(customers)
          .values({
            phone: input.customerPhone,
            fullName: input.customerName ?? order.customerName,
            email: input.customerEmail ?? order.customerEmail,
            defaultAddress: input.deliveryAddress ?? order.deliveryAddress,
            defaultCity: input.deliveryCity ?? order.deliveryCity,
          })
          .returning({ id: customers.id });
        if (customer) await addCustomerPhone(tx, customer.id, { phone: input.customerPhone });
      }
      changes.customerPhone = input.customerPhone;
      if (customer) changes.customerId = customer.id;
      changed.push('phone');
    }

    // District or area changed: the zone (and, while editable, the charge) follows the address.
    // Old orders without a stored district keep their zone on an area-only edit.
    const district = input.deliveryDistrict || order.deliveryDistrict || '';
    if ((input.deliveryDistrict || input.deliveryCity) && district) {
      const kind = zoneKindForDistrict(district, input.deliveryCity ?? order.deliveryCity);
      const zones = await tx.select().from(deliveryZones).where(eq(deliveryZones.isActive, true));
      const zone = zones.find((z) => kind && zoneKindForZoneName(z.name) === kind);
      if (!zone) {
        throw new BadRequestException(`No active delivery zone for the district "${district}".`);
      }
      if (zone.id !== order.deliveryZoneId) {
        changes.deliveryZoneId = zone.id;
        changed.push(`zone (${zone.name})`);
        if (ITEM_EDITABLE_STATUSES.has(order.status)) {
          const newCharge = Number(zone.charge);
          const total = Math.max(
            0,
            Number(order.subtotalAmount) - Number(order.discountAmount) + newCharge,
          );
          changes.deliveryCharge = newCharge.toFixed(2);
          changes.totalAmount = total.toFixed(2);
        }
      }
    }

    if (changed.length === 0) {
      return { orderId: order.id, orderNumber: order.orderNumber, changed };
    }

    await tx
      .update(orders)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    await tx.insert(orderStatusHistory).values({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: order.status,
      changedByAdminId: adminUserId,
      note: `Edited: ${changed.join(', ')}`,
    });
    // A new delivery address joins the customer's saved addresses.
    if (changes.deliveryAddress || changes.deliveryCity || changes.deliveryDistrict) {
      await rememberCustomerAddress(tx, changes.customerId ?? order.customerId, {
        district: changes.deliveryDistrict ?? order.deliveryDistrict,
        city: changes.deliveryCity ?? order.deliveryCity,
        address: changes.deliveryAddress ?? order.deliveryAddress,
      });
    }
    return { orderId: order.id, orderNumber: order.orderNumber, changed };
  });
}

/**
 * Replace an order's items, extra discount and delivery charge (Pending/Confirmed/Processing only).
 * Stock moves by the difference per variant under row locks; lines already in the order
 * keep their sold price, new lines use today's net price.
 */
export async function editOrderItems(
  orderId: string,
  input: AdminOrderEditItems,
  adminUserId: string,
) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
    if (!order) throw new NotFoundException(`Order not found: ${orderId}`);
    if (order.deletedAt) {
      throw new ConflictException('This order is in the trash. Restore it before editing.');
    }
    if (!ITEM_EDITABLE_STATUSES.has(order.status)) {
      throw new ConflictException(
        `Products can only be changed while the order is Pending, Confirmed or Processing (it is ${order.status}).`,
      );
    }

    const oldItems = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    // A variant can be on the order twice: once paid, once as a free gift.
    const lineKey = (variantId: string, isGift: boolean | undefined) =>
      `${variantId}:${isGift === true}`;
    const oldByLine = new Map(oldItems.map((item) => [lineKey(item.variantId, item.isGift), item]));
    const oldByVariant = new Map(oldItems.map((item) => [item.variantId, item]));
    // Paid and gift lines share stock, so stock moves by the per-variant sum.
    const sumByVariant = (lines: ReadonlyArray<{ variantId: string; quantity: number }>) => {
      const sums = new Map<string, number>();
      for (const l of lines) sums.set(l.variantId, (sums.get(l.variantId) ?? 0) + l.quantity);
      return sums;
    };
    const oldQty = sumByVariant(oldItems);
    const variantIds = [
      ...new Set([...oldItems.map((i) => i.variantId), ...input.items.map((i) => i.variantId)]),
    ];

    const lockedVariants = await tx
      .select({
        id: productVariants.id,
        sku: productVariants.sku,
        volumeMl: productVariants.volumeMl,
        variantType: productVariants.variantType,
        price: productVariants.price,
        discountType: productVariants.discountType,
        discountValue: productVariants.discountValue,
        stockQuantity: productVariants.stockQuantity,
        isActive: productVariants.isActive,
        productName: products.name,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(inArray(productVariants.id, variantIds))
      .for('update');
    const variants = new Map(lockedVariants.map((v) => [v.id, v]));

    const productNameOf = (variantId: string) =>
      oldByVariant.get(variantId)?.productName ??
      variants.get(variantId)?.productName ??
      'This gift';
    // Gift prices and stock are checked first, so nothing changes if any line is wrong.
    for (const line of input.items) {
      const variant = variants.get(line.variantId);
      const worth = oldByVariant.get(line.variantId)?.originalUnitPrice ?? variant?.price;
      if (line.isGift && worth !== undefined && worth !== null) {
        giftUnitPrice(line.giftPrice, Number(worth), productNameOf(line.variantId));
      }
    }

    const newQty = sumByVariant(input.items);
    for (const variantId of variantIds) {
      const variant = variants.get(variantId);
      const delta = (newQty.get(variantId) ?? 0) - (oldQty.get(variantId) ?? 0);
      if (!variant) {
        if (delta > 0) throw new NotFoundException('A selected product variant no longer exists');
        continue;
      }
      if (delta > 0 && !oldByVariant.has(variantId) && !variant.isActive) {
        throw new NotFoundException(`"${variant.productName}" is no longer available`);
      }
      if (delta > variant.stockQuantity) {
        throw new ConflictException(
          `Not enough stock for "${variant.productName}" (${variant.volumeMl} ml): only ${variant.stockQuantity} more available.`,
        );
      }
    }

    // Move stock by the difference and log it.
    const summary: string[] = [];
    for (const variantId of variantIds) {
      const variant = variants.get(variantId);
      const before = oldQty.get(variantId) ?? 0;
      const after = newQty.get(variantId) ?? 0;
      const delta = after - before;
      if (!variant || delta === 0) continue;
      const previousStock = variant.stockQuantity;
      const newStock = previousStock - delta;
      variant.stockQuantity = newStock;
      await tx
        .update(productVariants)
        .set({ stockQuantity: newStock, updatedAt: new Date() })
        .where(eq(productVariants.id, variantId));
      await tx.insert(inventoryLogs).values({
        variantId,
        changeType: 'order_edit_adjust',
        quantityChange: -delta,
        previousStock,
        newStock,
        referenceId: order.id,
        note: `Order ${order.orderNumber} edited: ${before} -> ${after}`,
      });
      summary.push(`${variant.productName} ${before} -> ${after}`);
    }

    // Rebuild the lines.
    await tx.delete(orderItems).where(eq(orderItems.orderId, order.id));
    let subtotal = 0;
    const gifts: string[] = [];
    for (const line of input.items) {
      const isGift = line.isGift === true;
      const same = oldByLine.get(lineKey(line.variantId, isGift));
      // Name, label and worth come from the order (any line of this variant) when it had one.
      const old = same ?? oldByVariant.get(line.variantId);
      const variant = variants.get(line.variantId)!;
      const unitPrice = isGift
        ? giftUnitPrice(
            line.giftPrice,
            Number(old?.originalUnitPrice ?? variant.price),
            productNameOf(line.variantId),
          )
        : same
          ? Number(same.unitPrice)
          : computeNetVariantPrice(
              Number(variant.price),
              variant.discountType,
              variant.discountValue === null ? null : Number(variant.discountValue),
            );
      const totalPrice = unitPrice * line.quantity;
      subtotal += totalPrice;
      const productName = old?.productName ?? variant.productName;
      const variantLabel = old?.variantLabel ?? buildOrderVariantLabel(variant);
      if (isGift) gifts.push(giftNote(line.quantity, productName, variantLabel, unitPrice));
      await tx.insert(orderItems).values({
        orderId: order.id,
        variantId: line.variantId,
        productName,
        variantVolumeMl: old?.variantVolumeMl ?? variant.volumeMl,
        variantLabel,
        sku: old?.sku ?? variant.sku,
        unitPrice: unitPrice.toFixed(2),
        originalUnitPrice: old ? old.originalUnitPrice : Number(variant.price).toFixed(2),
        quantity: line.quantity,
        totalPrice: totalPrice.toFixed(2),
        isGift,
      });
    }
    subtotal = Math.round(subtotal * 100) / 100;

    let discountAmount = 0;
    if (input.discount) {
      const raw =
        input.discount.type === 'percentage'
          ? (subtotal * input.discount.value) / 100
          : input.discount.value;
      discountAmount = Math.round(Math.min(raw, subtotal) * 100) / 100;
    }
    const deliveryCharge = input.deliveryCharge ?? Number(order.deliveryCharge);
    const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge);

    await tx
      .update(orders)
      .set({
        subtotalAmount: subtotal.toFixed(2),
        discountAmount: discountAmount.toFixed(2),
        // The admin's discount replaces any coupon on the order.
        couponId: null,
        deliveryCharge: deliveryCharge.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));

    const totalNote = `total ${Number(order.totalAmount).toFixed(2)} -> ${totalAmount.toFixed(2)} BDT`;
    await tx.insert(orderStatusHistory).values({
      orderId: order.id,
      fromStatus: order.status,
      toStatus: order.status,
      changedByAdminId: adminUserId,
      note: `Products edited${summary.length ? `: ${summary.join('; ')}` : ''} (${totalNote})${
        gifts.length ? `. Gift: ${gifts.join(', ')}` : ''
      }`,
    });

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      subtotalAmount: subtotal,
      discountAmount,
      deliveryCharge,
      totalAmount,
    };
  });
}
