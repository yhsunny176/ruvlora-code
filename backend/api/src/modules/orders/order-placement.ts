import { BadRequestException, ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { eq, and, sql, inArray, or, lt, isNull } from 'drizzle-orm';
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
  coupons,
} from '../../database/schema';
import {
  buildOrderVariantLabel,
  computeNetVariantPrice,
  couponRejectionMessage,
  evaluateCoupon,
  deliveryZoneMatchesDistrict,
  toLocalBdPhone,
} from '@ruvlora/shared';
import { couponNotFoundMessage, toCouponRules } from '../coupons/coupons.service';
import type { AdminManualOrder, CreateOrderDto } from '@ruvlora/shared';
import { buildOrderNumber } from './dhaka-time';
import { isUniqueViolation } from '../../common/pg-errors';
import { type Tx } from './orders.sql';

const logger = new Logger('OrdersRepository');

/**
 * The zone must be the one the address belongs to (Dhaka city -> Inside Dhaka, outer Dhaka
 * areas / Gazipur / Narayanganj -> Sub Dhaka, else Outside Dhaka), so a client cannot pick
 * a cheaper charge than its address gets.
 */
export function assertZoneMatchesDistrict(zoneName: string, district: string, area = ''): void {
  if (!deliveryZoneMatchesDistrict(zoneName, district, area)) {
    throw new BadRequestException(
      `Delivery zone "${zoneName}" does not match the address (${area ? `${area}, ` : ''}${district}). Please reselect your district and area.`,
    );
  }
}

/**
 * Re-runs an order-placement transaction (at most 3 tries) when a unique key clashes: a repeated
 * random order number, or two first orders from the same new phone at once. Postgres aborts the
 * transaction on the clash, so nothing from the failed try is kept.
 */
async function retryOnUniqueClash<T>(place: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await place();
    } catch (error) {
      if (attempt >= 3 || !isUniqueViolation(error)) throw error;
    }
  }
}

/** Customer, delivery and items for one order (shared by checkout and manual orders). */
interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  deliveryAddress: string;
  deliveryDistrict: string;
  deliveryCity: string;
  deliveryZoneId: string;
  /** `isGift` (admin orders only): free, or `giftPrice` per unit; still takes stock. */
  items: ReadonlyArray<{
    variantId: string;
    quantity: number;
    isGift?: boolean;
    giftPrice?: number | undefined;
  }>;
  couponCode?: string | null | undefined;
  /** Order note (printed on the invoice). */
  note: string | null;
}

interface PlaceOrderOptions {
  source: string;
  createdByAdminId: string | null;
  initialStatus: 'pending' | 'confirmed';
  ipAddress: string | null;
  userAgent: string | null;
  turnstileVerified: boolean;
  /** Admin discount on the subtotal; replaces any coupon. */
  manualDiscount?: { type: 'percentage' | 'fixed_amount'; value: number } | null;
  /** Replaces the zone's delivery charge. */
  deliveryChargeOverride?: number | null;
  /** When set, a history row records who created the order. */
  historyNote?: string;
  /** Backdated manual order: sets created_at and the order number's date. */
  orderDate?: Date | null;
  /** Storefront account that placed the order while signed in. */
  placedByProfileId?: string | null;
}

/** A gift's price per unit: free unless the admin set a special price, never above its worth. */
export function giftUnitPrice(
  giftPrice: number | undefined,
  worth: number,
  productName: string,
): number {
  const price = giftPrice ?? 0;
  if (price > worth) {
    throw new BadRequestException(
      `The gift price for "${productName}" can't be more than its price (${worth.toFixed(2)} BDT).`,
    );
  }
  return price;
}

/** "1 × Name (label)" plus " at 500.00 BDT each" for a gift with a special price. */
export function giftNote(
  quantity: number,
  productName: string,
  variantLabel: string,
  unitPrice: number,
): string {
  const base = `${quantity} × ${productName} (${variantLabel})`;
  return unitPrice > 0 ? `${base} at ${unitPrice.toFixed(2)} BDT each` : base;
}

/** Storefront COD checkout (Turnstile and blocklist already checked by CheckoutService). */
export async function createAtomicOrder(
  dto: CreateOrderDto,
  clientIp: string,
  userAgent?: string,
  placedByProfileId: string | null = null,
) {
  return retryOnUniqueClash(() =>
    db.transaction((tx) =>
      placeOrderInTx(
        tx,
        { ...dto, note: dto.orderNotes ?? null, customerEmail: dto.customerEmail ?? null },
        {
          source: 'web',
          createdByAdminId: null,
          initialStatus: 'pending',
          ipAddress: clientIp,
          userAgent: userAgent ?? null,
          turnstileVerified: true,
          placedByProfileId,
        },
      ),
    ),
  );
}

/** Order taken by an admin (phone, WhatsApp…): no Turnstile, records the admin and history. */
export async function createManualOrder(
  input: AdminManualOrder,
  ctx: { adminId: string; historyNote: string },
) {
  return retryOnUniqueClash(() =>
    db.transaction((tx) =>
      placeOrderInTx(
        tx,
        { ...input, couponCode: null },
        {
          source: input.source,
          createdByAdminId: ctx.adminId,
          initialStatus: input.initialStatus,
          ipAddress: null,
          userAgent: null,
          turnstileVerified: false,
          manualDiscount: input.discount,
          deliveryChargeOverride: input.deliveryChargeOverride,
          historyNote: ctx.historyNote,
          orderDate: input.orderDate ? new Date(input.orderDate) : null,
        },
      ),
    ),
  );
}

/**
 * Locks the coupon row (FOR UPDATE) so concurrent checkouts see each other's usage,
 * checks it with the shared rules and counts the use. A coupon that does not apply
 * fails the order, so the shopper is never charged more than they expected.
 */
async function applyCouponInTx(
  tx: Tx,
  code: string,
  subtotal: number,
  customerPhone: string,
): Promise<{ couponId: string; discount: number }> {
  const [coupon] = await tx
    .select()
    .from(coupons)
    .where(eq(coupons.code, code.trim().toUpperCase()))
    .limit(1)
    .for('update');

  if (!coupon) {
    throw new BadRequestException(couponNotFoundMessage(code));
  }

  const rules = toCouponRules(coupon);
  const result = evaluateCoupon(rules, subtotal, new Date());
  if (!result.ok) {
    throw new BadRequestException(couponRejectionMessage(result.reason, rules));
  }

  // One use per customer phone (any of their numbers). Cancelled orders still count because
  // coupons are not given back; trashed orders do not. The coupon row lock above serialises
  // two simultaneous orders from the same phone.
  const customerId = await findCustomerIdByPhone(tx, customerPhone);
  if (customerId) {
    const [used] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.couponId, coupon.id),
          eq(orders.customerId, customerId),
          isNull(orders.deletedAt),
        ),
      )
      .limit(1);
    if (used) {
      throw new BadRequestException(
        `You have already used this coupon (${coupon.code}). Each coupon can be used once per phone number.`,
      );
    }
  }

  // Guarded increment: never let usage pass the limit, even if the lock were bypassed.
  const counted = await tx
    .update(coupons)
    .set({ usageCount: sql`${coupons.usageCount} + 1` })
    .where(
      and(
        eq(coupons.id, coupon.id),
        or(isNull(coupons.usageLimit), lt(coupons.usageCount, coupons.usageLimit)),
      ),
    )
    .returning({ id: coupons.id });
  if (counted.length === 0) {
    throw new ConflictException('This coupon has just reached its usage limit.');
  }

  return { couponId: coupon.id, discount: result.discount };
}

/**
 * The one order-placement path: lock variants (FOR UPDATE), price from the DB, check stock
 * and zone, upsert the customer, insert order + items, decrement stock with inventory logs.
 */
async function placeOrderInTx(tx: Tx, dto: PlaceOrderInput, options: PlaceOrderOptions) {
  // 1. Lock Variant Rows (SELECT ... FOR UPDATE) to prevent concurrency oversell
  // A variant can appear twice (paid + gift line): lock it once, check stock on the sum.
  const variantIds = [...new Set(dto.items.map((i) => i.variantId))];

  const lockedVariants = await tx
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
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
    .where(and(inArray(productVariants.id, variantIds), eq(productVariants.isActive, true)))
    .for('update');

  if (lockedVariants.length !== variantIds.length) {
    throw new NotFoundException('One or more selected fragrance variants are no longer available');
  }

  const variantMap = new Map(lockedVariants.map((v) => [v.id, v]));

  // 2. Validate Stock and Calculate Subtotal using DB prices (no client tampering)
  let subtotalAmount = 0;
  const orderItemsToInsert: Array<{
    variantId: string;
    productName: string;
    variantVolumeMl: number;
    variantLabel: string;
    sku: string;
    unitPrice: string;
    originalUnitPrice: string;
    quantity: number;
    totalPrice: string;
    isGift: boolean;
  }> = [];
  const neededByVariant = new Map<string, number>();

  for (const item of dto.items) {
    const variant = variantMap.get(item.variantId);
    if (!variant) {
      throw new NotFoundException(`Variant not found: ${item.variantId}`);
    }

    const needed = (neededByVariant.get(variant.id) ?? 0) + item.quantity;
    neededByVariant.set(variant.id, needed);
    if (variant.stockQuantity < needed) {
      throw new ConflictException(
        `Insufficient stock for "${variant.productName}" (${variant.volumeMl}ml). Only ${variant.stockQuantity} remaining.`,
      );
    }

    const isGift = item.isGift === true;
    // Same discounted price the storefront shows (shared rule with the public catalog); gifts are
    // free or at the admin's special price.
    const unitPriceNum = isGift
      ? giftUnitPrice(item.giftPrice, Number(variant.price), variant.productName)
      : computeNetVariantPrice(
          Number(variant.price),
          variant.discountType,
          variant.discountValue === null ? null : Number(variant.discountValue),
        );
    const itemTotal = unitPriceNum * item.quantity;
    subtotalAmount += itemTotal;

    orderItemsToInsert.push({
      variantId: variant.id,
      productName: variant.productName,
      variantVolumeMl: variant.volumeMl,
      variantLabel: buildOrderVariantLabel(variant),
      sku: variant.sku,
      unitPrice: unitPriceNum.toFixed(2),
      originalUnitPrice: Number(variant.price).toFixed(2),
      quantity: item.quantity,
      totalPrice: itemTotal.toFixed(2),
      isGift,
    });
  }

  // 3. Validate Delivery Zone
  const [zone] = await tx
    .select()
    .from(deliveryZones)
    .where(and(eq(deliveryZones.id, dto.deliveryZoneId), eq(deliveryZones.isActive, true)))
    .limit(1);

  if (!zone) {
    throw new NotFoundException('Selected delivery zone is invalid or inactive');
  }

  assertZoneMatchesDistrict(zone.name, dto.deliveryDistrict, dto.deliveryCity);

  const deliveryCharge = options.deliveryChargeOverride ?? Number(zone.charge);

  // 4. Coupon Validation (if provided)
  let discountAmount = 0;
  let appliedCouponId: string | null = null;

  if (options.manualDiscount) {
    const { type, value } = options.manualDiscount;
    const raw = type === 'percentage' ? (subtotalAmount * value) / 100 : value;
    discountAmount = Math.round(Math.min(raw, subtotalAmount) * 100) / 100;
  } else if (dto.couponCode) {
    const applied = await applyCouponInTx(tx, dto.couponCode, subtotalAmount, dto.customerPhone);
    appliedCouponId = applied.couponId;
    discountAmount = applied.discount;
  }

  const totalAmount = Math.max(0, subtotalAmount - discountAmount + deliveryCharge);

  // 5. Upsert Customer Record: found by any of their numbers (01… or +880…).
  const existingCustomerId = await findCustomerIdByPhone(tx, dto.customerPhone);
  let customer: { id: string } | undefined;

  if (!existingCustomerId) {
    const [newCustomer] = await tx
      .insert(customers)
      .values({
        phone: toLocalBdPhone(dto.customerPhone),
        fullName: dto.customerName,
        email: dto.customerEmail,
        defaultAddress: dto.deliveryAddress,
        defaultCity: dto.deliveryCity,
        totalOrdersCount: 1,
        totalSpent: totalAmount.toFixed(2),
      })
      .returning({ id: customers.id });
    customer = newCustomer;
    if (customer) await addCustomerPhone(tx, customer.id, { phone: dto.customerPhone });
  } else {
    customer = { id: existingCustomerId };
    // The saved name/email stay as the admin keeps them; the order has its own copy.
    await tx
      .update(customers)
      .set({
        email: sql`coalesce(${customers.email}, ${dto.customerEmail ?? null})`,
        defaultAddress: dto.deliveryAddress,
        defaultCity: dto.deliveryCity,
        totalOrdersCount: sql`${customers.totalOrdersCount} + 1`,
        totalSpent: sql`${customers.totalSpent} + ${totalAmount.toFixed(2)}`,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, customer.id));
  }

  if (customer) {
    await rememberCustomerAddress(
      tx,
      customer.id,
      {
        district: dto.deliveryDistrict,
        city: dto.deliveryCity,
        address: dto.deliveryAddress,
      },
      options.orderDate ?? new Date(),
    );
  }

  if (!customer) {
    throw new Error('Failed to resolve customer record');
  }

  // 6. Generate Human-Readable Order Number (RL-YYYYMMDD-XXXX)
  const orderNumber = buildOrderNumber(options.orderDate ?? new Date());

  // 7. Insert Order
  const [newOrder] = await tx
    .insert(orders)
    .values({
      orderNumber,
      customerId: customer.id,
      customerName: dto.customerName,
      customerPhone: dto.customerPhone,
      customerEmail: dto.customerEmail,
      deliveryAddress: dto.deliveryAddress,
      deliveryCity: dto.deliveryCity,
      deliveryDistrict: dto.deliveryDistrict,
      deliveryZoneId: zone.id,
      deliveryCharge: deliveryCharge.toFixed(2),
      subtotalAmount: subtotalAmount.toFixed(2),
      discountAmount: discountAmount.toFixed(2),
      couponId: appliedCouponId,
      totalAmount: totalAmount.toFixed(2),
      paymentMethod: 'COD',
      status: options.initialStatus,
      source: options.source,
      createdByAdminId: options.createdByAdminId,
      placedByProfileId: options.placedByProfileId ?? null,
      adminNotes: dto.note,
      ipAddress: options.ipAddress,
      userAgent: options.userAgent,
      turnstileVerified: options.turnstileVerified,
      ...(options.orderDate ? { createdAt: options.orderDate } : {}),
    })
    .returning();

  if (!newOrder) {
    throw new Error('Failed to create order');
  }

  // 8. Insert Order Items & Decrement Stock atomically
  for (const item of orderItemsToInsert) {
    await tx.insert(orderItems).values({
      orderId: newOrder.id,
      variantId: item.variantId,
      productName: item.productName,
      variantVolumeMl: item.variantVolumeMl,
      variantLabel: item.variantLabel,
      sku: item.sku,
      unitPrice: item.unitPrice,
      originalUnitPrice: item.originalUnitPrice,
      quantity: item.quantity,
      totalPrice: item.totalPrice,
      isGift: item.isGift,
    });

    const variant = variantMap.get(item.variantId)!;
    const previousStock = variant.stockQuantity;
    const newStock = previousStock - item.quantity;
    variant.stockQuantity = newStock; // the same variant's gift line starts from here

    // Decrement stock
    await tx
      .update(productVariants)
      .set({
        stockQuantity: newStock,
        updatedAt: new Date(),
      })
      .where(eq(productVariants.id, item.variantId));

    // Append to immutable inventory log
    await tx.insert(inventoryLogs).values({
      variantId: item.variantId,
      changeType: 'order_reserved',
      quantityChange: -item.quantity,
      previousStock,
      newStock,
      referenceId: newOrder.id,
      note: `COD Order reserved: ${orderNumber}`,
    });
  }

  // Manual orders get a history row (who created it, and the starting status).
  if (options.historyNote) {
    const gifts = orderItemsToInsert
      .filter((item) => item.isGift)
      .map((item) =>
        giftNote(item.quantity, item.productName, item.variantLabel, Number(item.unitPrice)),
      );
    await tx.insert(orderStatusHistory).values({
      orderId: newOrder.id,
      fromStatus: 'pending',
      toStatus: options.initialStatus,
      changedByAdminId: options.createdByAdminId,
      note: gifts.length
        ? `${options.historyNote}. Includes gift: ${gifts.join(', ')}`
        : options.historyNote,
    });
  }

  logger.log(
    `Created ${options.source} order ${orderNumber} for ${dto.customerPhone} (Total: ${totalAmount} BDT)`,
  );

  return {
    orderId: newOrder.id,
    orderNumber: newOrder.orderNumber,
    status: newOrder.status,
    subtotalAmount,
    discountAmount,
    deliveryCharge,
    totalAmount,
  };
}
