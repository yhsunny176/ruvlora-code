import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  eq,
  and,
  sql,
  inArray,
  desc,
  asc,
  ilike,
  or,
  gt,
  gte,
  lt,
  isNull,
  isNotNull,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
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
  adminUsers,
  brands,
  orderFraudChecks,
} from '../../database/schema';
import {
  buildOrderVariantLabel,
  computeNetVariantPrice,
  couponRejectionMessage,
  CUSTOMER_CANCEL_NOTE,
  customerCanCancelOrder,
  defaultOrderStatusNote,
  evaluateCoupon,
  orderStatusHoldsStock,
  deliveryZoneMatchesDistrict,
  toLocalBdPhone,
  zoneKindForDistrict,
  zoneKindForZoneName,
  DEFAULT_FRAUD_CHECK_SETTINGS,
  invoiceDataFromOrder,
  type InvoiceData,
} from '@ruvlora/shared';
import { loadPrimaryImageUrls } from '../catalog/products.service';
import { couponNotFoundMessage, toCouponRules } from '../coupons/coupons.service';
import type {
  AdminManualOrder,
  AdminOrderBulkResult,
  AdminOrderBulkStatus,
  AdminOrderEditDetails,
  OrderStatus,
  AdminOrderEditItems,
  AdminOrderDetail,
  AdminOrderListQuery,
  AdminOrderListResponse,
  AdminOrderNotes,
  AdminNewOrders,
  AdminReturnsSummary,
  AdminReturnsSummaryQuery,
  CreateOrderDto,
  FraudCheckSettings,
  UpdateOrderStatusDto,
} from '@ruvlora/shared';
import {
  buildReturnsSummary,
  buildStatusCounts,
  toAdminOrderDetail,
  toAdminOrderListItem,
  type AdminOrderListRow,
  type ReturnsSummaryRow,
} from './orders-admin.mappers';
import { buildOrderNumber, formatDhakaDateTime } from './dhaka-time';
import { isUniqueViolation } from '../../common/pg-errors';
import { dhakaDayRange, phoneSearchDigits } from '../../common/search-filters';

/**
 * SQL twin of the shared `riskLevel` (same order of rules), plus `unchecked` when there is no
 * `done` check, so `?risk=` filters and counts in the database. Keep the two in step.
 */
export function fraudRiskSql(settings: FraudCheckSettings): SQL<string> {
  const f = orderFraudChecks;
  return sql<string>`case
    when ${f.status} is distinct from 'done' then 'unchecked'
    when ${f.reports} > 0 then 'high'
    when ${f.successRate} is null or ${f.totalParcels} < ${settings.minParcels} then 'new'
    when ${f.successRate} < ${settings.highBelow} then 'high'
    when ${f.successRate} < ${settings.safeFrom} then 'medium'
    else 'safe'
  end`;
}

/** The check columns the order list shows (no couriers). */
const listFraudCheckColumns = {
  status: orderFraudChecks.status,
  provider: orderFraudChecks.provider,
  totalParcels: orderFraudChecks.totalParcels,
  delivered: orderFraudChecks.delivered,
  returned: orderFraudChecks.returned,
  reports: orderFraudChecks.reports,
  successRate: orderFraudChecks.successRate,
  checkedAt: orderFraudChecks.checkedAt,
  lastError: orderFraudChecks.lastError,
};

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

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Orders whose items are still taken from stock (cancelled when moved to trash). */
const ACTIVE_STOCK_STATUSES: ReadonlySet<string> = new Set([
  'pending',
  'confirmed',
  'processing',
  'shipped',
]);
const TRASH_NOTE = 'Moved to trash';

const statusName = (status: OrderStatus) => status.charAt(0).toUpperCase() + status.slice(1);

/** Second admin_users join (who moved the order to trash). */
const deletedBy = alias(adminUsers, 'deleted_by_admin');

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

type BulkOutcome = { done: string } | { skipped: string };

/** Statuses in which products, discount and delivery charge can still be changed. */
const ITEM_EDITABLE_STATUSES: ReadonlySet<string> = new Set(['pending', 'confirmed', 'processing']);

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

/**
 * `"orders"."id"` written out in full: Drizzle drops the table name on single-table selects,
 * and a bare "id" inside a correlated subquery would bind to the subquery's own table.
 */
const outerOrderId = sql`${sql.identifier('orders')}.${sql.identifier('id')}`;

/** Latest status-history note for the order's move into `status`. */
const latestHistoryNote = (status: 'cancelled' | 'returned') => sql`(
  select nullif(trim(h.note), '') from ${orderStatusHistory} h
  where h.order_id = ${outerOrderId} and h.to_status = ${status}
  order by h.created_at desc limit 1
)`;

/** Why a cancelled/returned order ended: the cancel reason or the return note. */
const orderReasonSql = sql<string | null>`case
  when ${orders.status} = 'cancelled'
    then coalesce(nullif(trim(${orders.cancelReason}), ''), ${latestHistoryNote('cancelled')})
  when ${orders.status} = 'returned' then ${latestHistoryNote('returned')}
end`;

/** Units this order's cancellation or return put back in stock. */
const unitsRestockedSql = sql<number>`(
  select coalesce(sum(l.quantity_change), 0)::int from ${inventoryLogs} l
  where l.reference_id = ${outerOrderId}
    and l.change_type in ('order_cancelled_restock', 'order_returned_restock')
)`;

/** A gift's price per unit: free unless the admin set a special price, never above its worth. */
function giftUnitPrice(giftPrice: number | undefined, worth: number, productName: string): number {
  const price = giftPrice ?? 0;
  if (price > worth) {
    throw new BadRequestException(
      `The gift price for "${productName}" can't be more than its price (${worth.toFixed(2)} BDT).`,
    );
  }
  return price;
}

/** "1 × Name (label)" plus " at 500.00 BDT each" for a gift with a special price. */
function giftNote(
  quantity: number,
  productName: string,
  variantLabel: string,
  unitPrice: number,
): string {
  const base = `${quantity} × ${productName} (${variantLabel})`;
  return unitPrice > 0 ? `${base} at ${unitPrice.toFixed(2)} BDT each` : base;
}

@Injectable()
export class OrdersRepository {
  private readonly logger = new Logger(OrdersRepository.name);

  /** Storefront COD checkout (Turnstile and blocklist already checked by CheckoutService). */
  async createAtomicOrder(
    dto: CreateOrderDto,
    clientIp: string,
    userAgent?: string,
    placedByProfileId: string | null = null,
  ) {
    return retryOnUniqueClash(() =>
      db.transaction((tx) =>
        this.placeOrderInTx(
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
  async createManualOrder(input: AdminManualOrder, ctx: { adminId: string; historyNote: string }) {
    return retryOnUniqueClash(() =>
      db.transaction((tx) =>
        this.placeOrderInTx(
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
  private async applyCouponInTx(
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
  private async placeOrderInTx(tx: Tx, dto: PlaceOrderInput, options: PlaceOrderOptions) {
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
      throw new NotFoundException(
        'One or more selected fragrance variants are no longer available',
      );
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
      const applied = await this.applyCouponInTx(
        tx,
        dto.couponCode,
        subtotalAmount,
        dto.customerPhone,
      );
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

    this.logger.log(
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

  /**
   * Customer details and past orders for a phone (manual order form autofill). Orders count for
   * the person, across all their numbers.
   */
  async lookupCustomer(phone: string) {
    const local = toLocalBdPhone(phone);
    const customerId = await findCustomerIdByPhone(db, local);
    if (!customerId) {
      return {
        found: false,
        phone: local,
        customer: null,
        orders: { total: 0, delivered: 0, returned: 0, cancelled: 0 },
      };
    }
    const [[customer], statusRows] = await Promise.all([
      db
        .select({
          name: customers.fullName,
          email: customers.email,
          defaultAddress: customers.defaultAddress,
          defaultCity: customers.defaultCity,
        })
        .from(customers)
        .where(eq(customers.id, customerId))
        .limit(1),
      db
        .select({ status: orders.status, count: sql<number>`count(*)::int` })
        .from(orders)
        .where(and(eq(orders.customerId, customerId), isNull(orders.deletedAt)))
        .groupBy(orders.status),
    ]);
    const counts = buildStatusCounts(statusRows);
    return {
      found: Boolean(customer),
      phone: local,
      customer: customer ?? null,
      orders: {
        total: counts.all,
        delivered: counts.delivered,
        returned: counts.returned,
        cancelled: counts.cancelled,
      },
    };
  }

  /** Active variants matching a product, brand or SKU search, priced like checkout. */
  async searchVariantsForOrder(q: string) {
    const term = q.trim();
    if (term.length < 2) return { items: [] };
    const pattern = `%${term}%`;
    return this.loadOrderVariants(
      and(
        eq(productVariants.isActive, true),
        or(
          ilike(products.name, pattern),
          ilike(brands.name, pattern),
          ilike(productVariants.sku, pattern),
        ),
      )!,
      20,
    );
  }

  /** Specific variants (even inactive) with current stock: used to edit an existing order. */
  async variantsForOrderByIds(ids: readonly string[]) {
    if (ids.length === 0) return { items: [] };
    return this.loadOrderVariants(inArray(productVariants.id, [...ids]), ids.length);
  }

  private async loadOrderVariants(where: SQL, limit: number) {
    const rows = await db
      .select({
        variantId: productVariants.id,
        productId: products.id,
        productName: products.name,
        productPublished: products.isActive,
        brandName: brands.name,
        sku: productVariants.sku,
        volumeMl: productVariants.volumeMl,
        variantType: productVariants.variantType,
        price: productVariants.price,
        discountType: productVariants.discountType,
        discountValue: productVariants.discountValue,
        stock: productVariants.stockQuantity,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(where)
      .orderBy(asc(products.name), asc(productVariants.volumeMl))
      .limit(limit);

    const images = await loadPrimaryImageUrls([...new Set(rows.map((r) => r.productId))]);
    return {
      items: rows.map((row) => {
        const original = Number(row.price);
        return {
          variantId: row.variantId,
          productId: row.productId,
          productName: row.productName,
          brandName: row.brandName,
          variantLabel: buildOrderVariantLabel(row),
          sku: row.sku,
          unitPrice: computeNetVariantPrice(
            original,
            row.discountType,
            row.discountValue === null ? null : Number(row.discountValue),
          ),
          originalUnitPrice: original,
          stock: row.stock,
          productPublished: row.productPublished,
          image: images[row.productId] ?? null,
        };
      }),
    };
  }

  async listAdminOrders(
    query: AdminOrderListQuery,
    fraudSettings: FraudCheckSettings,
  ): Promise<AdminOrderListResponse> {
    const page = query.page;
    const limit = query.limit;

    // Filters shared by the list and the per-status counts (everything except status).
    const base: SQL[] = [
      query.view === 'trash' ? isNotNull(orders.deletedAt) : isNull(orders.deletedAt),
    ];
    if (query.q) {
      const pattern = `%${query.q}%`;
      const digits = phoneSearchDigits(query.q);
      const searches = [
        ilike(orders.orderNumber, pattern),
        ilike(orders.customerName, pattern),
        ilike(orders.customerEmail, pattern),
        ilike(orders.customerPhone, pattern),
      ];
      if (digits) searches.push(ilike(orders.customerPhone, `%${digits}%`));
      base.push(or(...searches)!);
    }
    const { start, endExclusive } = dhakaDayRange(query.from, query.to);
    if (start) base.push(gte(orders.createdAt, start));
    if (endExclusive) base.push(lt(orders.createdAt, endExclusive));
    if (query.zoneId) base.push(eq(orders.deliveryZoneId, query.zoneId));
    if (query.source) base.push(eq(orders.source, query.source));
    if (query.risk) base.push(sql`${fraudRiskSql(fraudSettings)} = ${query.risk}`);

    const filtered = query.status?.length ? [...base, inArray(orders.status, query.status)] : base;
    const where = filtered.length ? and(...filtered) : undefined;
    const baseWhere = base.length ? and(...base) : undefined;

    const sortOrder = {
      newest: [desc(orders.createdAt)],
      oldest: [asc(orders.createdAt)],
      total_desc: [desc(orders.totalAmount), desc(orders.createdAt)],
      total_asc: [asc(orders.totalAmount), desc(orders.createdAt)],
    }[query.sort];

    // Items are aggregated per order in SQL so the list is one query (no N+1).
    const itemsJson = sql<AdminOrderListRow['items']>`coalesce((
      select json_agg(json_build_object(
        'productName', oi.product_name,
        'variantLabel', coalesce(oi.variant_label, oi.variant_volume_ml || ' ml'),
        'quantity', oi.quantity
      ) order by oi.product_name, oi.id)
      from ${orderItems} oi where oi.order_id = ${orders.id}
    ), '[]'::json)`;
    const totalQuantity = sql<number>`(
      select coalesce(sum(oi.quantity), 0)::int from ${orderItems} oi where oi.order_id = ${orders.id}
    )`;
    const itemDiscount = sql<string>`(
      select coalesce(sum(greatest(oi.original_unit_price - oi.unit_price, 0) * oi.quantity), 0)
      from ${orderItems} oi where oi.order_id = ${orders.id} and not oi.is_gift
    )`;

    const [rows, countRows, statusRows] = await Promise.all([
      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          customerName: orders.customerName,
          customerEmail: orders.customerEmail,
          customerPhone: orders.customerPhone,
          subtotalAmount: orders.subtotalAmount,
          discountAmount: orders.discountAmount,
          deliveryCharge: orders.deliveryCharge,
          totalAmount: orders.totalAmount,
          status: orders.status,
          source: orders.source,
          createdAt: orders.createdAt,
          deletedAt: orders.deletedAt,
          shippingMethod: deliveryZones.name,
          items: itemsJson,
          totalQuantity,
          itemDiscount,
          reason: orderReasonSql,
          fraudCheck: listFraudCheckColumns,
        })
        .from(orders)
        .leftJoin(deliveryZones, eq(orders.deliveryZoneId, deliveryZones.id))
        .leftJoin(orderFraudChecks, eq(orderFraudChecks.orderId, orders.id))
        .where(where)
        .orderBy(...sortOrder)
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(orders)
        .leftJoin(orderFraudChecks, eq(orderFraudChecks.orderId, orders.id))
        .where(where),
      db
        .select({ status: orders.status, count: sql<number>`count(*)::int` })
        .from(orders)
        .leftJoin(orderFraudChecks, eq(orderFraudChecks.orderId, orders.id))
        .where(baseWhere)
        .groupBy(orders.status),
    ]);

    const total = countRows[0]?.count ?? 0;
    return {
      items: (rows as AdminOrderListRow[]).map((row) => toAdminOrderListItem(row, fraudSettings)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      statusCounts: buildStatusCounts(statusRows),
    };
  }

  /** Cancellations and returns among orders placed in the range (All Orders date basis). */
  async getReturnsSummary(query: AdminReturnsSummaryQuery): Promise<AdminReturnsSummary> {
    const { start, endExclusive } = dhakaDayRange(query.from, query.to);
    const range: SQL[] = [isNull(orders.deletedAt)];
    if (start) range.push(gte(orders.createdAt, start));
    if (endExclusive) range.push(lt(orders.createdAt, endExclusive));

    const [rows, deliveredRows] = await Promise.all([
      db
        .select({
          status: orders.status,
          reason: orderReasonSql,
          unitsRestocked: unitsRestockedSql,
        })
        .from(orders)
        .where(and(...range, inArray(orders.status, ['cancelled', 'returned']))),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(orders)
        .where(and(...range, eq(orders.status, 'delivered'))),
    ]);

    return buildReturnsSummary(rows as ReturnsSummaryRow[], Number(deliveredRows[0]?.count ?? 0));
  }

  /**
   * Storefront orders placed after `since` (trash excluded). Without `since` it only returns
   * the server time, which the admin keeps as its baseline. Times are compared at millisecond
   * precision because that is all a JS Date (and so `latestAt`) carries: otherwise an order
   * stamped at .123456 would stay "new" forever after the admin marks .123 as seen.
   */
  async countNewOrders(since: Date | undefined, now: Date = new Date()): Promise<AdminNewOrders> {
    const serverTime = now.toISOString();
    if (!since) return { count: 0, latestAt: null, serverTime };

    const [row] = await db
      .select({
        count: sql<number | string>`count(*)::int`,
        latestAt: sql<Date | string | null>`max(${orders.createdAt})`,
      })
      .from(orders)
      .where(
        and(
          isNull(orders.deletedAt),
          eq(orders.source, 'web'),
          gt(orders.createdAt, since),
          sql`date_trunc('milliseconds', ${orders.createdAt}) > ${since.toISOString()}::timestamptz`,
        ),
      );

    const count = Number(row?.count ?? 0);
    const latest = row?.latestAt ? new Date(row.latestAt) : null;
    return {
      count,
      latestAt:
        count > 0 && latest && !Number.isNaN(latest.getTime()) ? latest.toISOString() : null,
      serverTime,
    };
  }

  /** Current status of an order for the storefront tracker (trashed orders included). */
  async findOrderStatus(orderNumber: string): Promise<{ status: string; updatedAt: Date } | null> {
    const [row] = await db
      .select({ status: orders.status, updatedAt: orders.updatedAt })
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);
    return row ?? null;
  }

  /** Invoice data for one order, built exactly like the admin invoice (risk settings don't affect it). */
  async getInvoiceData(orderId: string): Promise<InvoiceData> {
    return invoiceDataFromOrder(
      await this.getAdminOrderDetail(orderId, DEFAULT_FRAUD_CHECK_SETTINGS),
    );
  }

  async getAdminOrderDetail(
    orderId: string,
    fraudSettings: FraudCheckSettings,
  ): Promise<AdminOrderDetail> {
    const [head] = await db
      .select({
        order: orders,
        zoneId: deliveryZones.id,
        zoneName: deliveryZones.name,
        zoneCharge: deliveryZones.charge,
        createdByName: adminUsers.fullName,
        deletedByName: deletedBy.fullName,
        fraudCheck: orderFraudChecks,
      })
      .from(orders)
      .leftJoin(deliveryZones, eq(orders.deliveryZoneId, deliveryZones.id))
      .leftJoin(orderFraudChecks, eq(orderFraudChecks.orderId, orders.id))
      .leftJoin(adminUsers, eq(orders.createdByAdminId, adminUsers.id))
      .leftJoin(deletedBy, eq(orders.deletedByAdminId, deletedBy.id))
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!head) {
      throw new NotFoundException(`Order not found: ${orderId}`);
    }

    const [itemRows, history, phoneStatusCounts] = await Promise.all([
      db
        .select({ item: orderItems, productId: productVariants.productId })
        .from(orderItems)
        .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
        .where(eq(orderItems.orderId, orderId))
        .orderBy(asc(orderItems.productName), asc(orderItems.id)),
      db
        .select({
          id: orderStatusHistory.id,
          fromStatus: orderStatusHistory.fromStatus,
          toStatus: orderStatusHistory.toStatus,
          note: orderStatusHistory.note,
          changedByAdminId: orderStatusHistory.changedByAdminId,
          changedByName: adminUsers.fullName,
          createdAt: orderStatusHistory.createdAt,
        })
        .from(orderStatusHistory)
        .leftJoin(adminUsers, eq(orderStatusHistory.changedByAdminId, adminUsers.id))
        .where(eq(orderStatusHistory.orderId, orderId))
        .orderBy(desc(orderStatusHistory.createdAt)),
      db
        .select({ status: orders.status, count: sql<number>`count(*)::int` })
        .from(orders)
        .where(and(eq(orders.customerId, head.order.customerId), isNull(orders.deletedAt)))
        .groupBy(orders.status),
    ]);

    const images = await loadPrimaryImageUrls([...new Set(itemRows.map((r) => r.productId))]);
    const items = itemRows.map(({ item, productId }) => ({
      ...item,
      image: images[productId] ?? null,
    }));

    return toAdminOrderDetail(
      {
        order: head.order,
        zone:
          head.zoneId && head.zoneName && head.zoneCharge
            ? { id: head.zoneId, name: head.zoneName, charge: head.zoneCharge }
            : null,
        createdByName: head.createdByName,
        deletedByName: head.deletedByName,
        items,
        history,
        phoneStatusCounts,
        fraudCheck: head.fraudCheck,
      },
      fraudSettings,
    );
  }

  /** Admin/courier notes only; no status history row (notes are not a status change). */
  async updateOrderNotes(orderId: string, notes: AdminOrderNotes) {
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

  async transitionOrderStatusAtomic(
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

      const restockedItemsCount = await this.applyStatusChangeInTx(
        tx,
        order,
        dto.status,
        dto.note ?? defaultOrderStatusNote(dto.status),
        adminUserId,
        dto.courierNotes,
      );

      this.logger.log(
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
  async bulkTransitionOrderStatus(
    input: AdminOrderBulkStatus,
    adminUserId: string,
  ): Promise<AdminOrderBulkResult> {
    const result: AdminOrderBulkResult = { done: [], skipped: [] };
    const note = input.note ?? defaultOrderStatusNote(input.status);
    for (const orderId of input.ids) {
      let orderNumber: string | null = null;
      try {
        const outcome = await db.transaction(async (tx): Promise<BulkOutcome> => {
          const [order] = await tx
            .select()
            .from(orders)
            .where(eq(orders.id, orderId))
            .for('update');
          if (!order) return { skipped: 'Order not found' };
          orderNumber = order.orderNumber;
          if (order.deletedAt) return { skipped: `${order.orderNumber} is in the trash` };
          if (order.status === input.status) {
            return { skipped: `${order.orderNumber} is already ${statusName(input.status)}` };
          }
          await this.applyStatusChangeInTx(tx, order, input.status, note, adminUserId);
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
          this.logger.error(`Bulk status change failed for order ${orderId}`, error as Error);
        }
      }
    }
    this.logger.log(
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
  private async applyStatusChangeInTx(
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
  async cancelOrderPlacedBy(profileId: string, orderNumber: string, reason?: string) {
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
      await this.applyStatusChangeInTx(tx, order, 'cancelled', note, null);
      this.logger.log(`Order ${order.orderNumber} cancelled by customer ${profileId}`);
      return { orderNumber: order.orderNumber, status: 'cancelled' as const };
    });
  }

  /**
   * Edit customer, delivery and notes (any status, not while in trash). A district moves the
   * order to that district's zone; the delivery charge follows only while Pending/Confirmed/Processing.
   */
  async editOrderDetails(orderId: string, input: AdminOrderEditDetails, adminUserId: string) {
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
  async editOrderItems(orderId: string, input: AdminOrderEditItems, adminUserId: string) {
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
      const oldByLine = new Map(
        oldItems.map((item) => [lineKey(item.variantId, item.isGift), item]),
      );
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

  /**
   * Move orders to the trash (owner decision 2026-12-01): an order still holding stock
   * (pending/confirmed/shipped) is cancelled and restocked first. Each order is its own
   * transaction, so one failure does not block the others.
   */
  async trashOrders(ids: readonly string[], adminUserId: string): Promise<AdminOrderBulkResult> {
    const result: AdminOrderBulkResult = { done: [], skipped: [] };
    for (const orderId of ids) {
      const outcome = await db.transaction(async (tx): Promise<BulkOutcome> => {
        const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for('update');
        if (!order) return { skipped: 'Order not found' };
        if (order.deletedAt) return { skipped: 'Already in trash' };

        let status = order.status;
        if (ACTIVE_STOCK_STATUSES.has(order.status)) {
          await this.applyStatusChangeInTx(tx, order, 'cancelled', TRASH_NOTE, adminUserId);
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
    this.logger.log(`Moved ${result.done.length} order(s) to trash by admin ${adminUserId}`);
    return result;
  }

  /** Take orders out of the trash. Their status is kept (trashed active orders are Cancelled). */
  async restoreOrders(ids: readonly string[], adminUserId: string): Promise<AdminOrderBulkResult> {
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
  async deleteOrdersPermanently(ids: readonly string[]): Promise<AdminOrderBulkResult> {
    if (ids.length === 0) return { done: [], skipped: [] };
    const removed = await db
      .delete(orders)
      .where(and(inArray(orders.id, [...ids]), isNotNull(orders.deletedAt)))
      .returning({ id: orders.id, orderNumber: orders.orderNumber });
    const removedIds = new Set(removed.map((r) => r.id));
    this.logger.warn(`Permanently deleted ${removed.length} order(s) from trash`);
    return {
      done: removed,
      skipped: ids
        .filter((orderId) => !removedIds.has(orderId))
        .map((orderId) => ({ id: orderId, reason: 'Move it to trash first' })),
    };
  }

  /** Permanently delete everything in the trash. */
  async emptyTrash(): Promise<{ deleted: number }> {
    const removed = await db
      .delete(orders)
      .where(isNotNull(orders.deletedAt))
      .returning({ id: orders.id });
    this.logger.warn(`Emptied trash: ${removed.length} order(s) permanently deleted`);
    return { deleted: removed.length };
  }
}
