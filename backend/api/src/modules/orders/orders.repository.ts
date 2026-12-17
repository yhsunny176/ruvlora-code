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
  adminUsers,
  brands,
  orderFraudChecks,
} from '../../database/schema';
import {
  buildOrderVariantLabel,
  computeNetVariantPrice,
  CUSTOMER_CANCEL_NOTE,
  customerCanCancelOrder,
  defaultOrderStatusNote,
  orderStatusHoldsStock,
  toLocalBdPhone,
  zoneKindForDistrict,
  zoneKindForZoneName,
  DEFAULT_FRAUD_CHECK_SETTINGS,
  invoiceDataFromOrder,
  type InvoiceData,
} from '@ruvlora/shared';
import { loadPrimaryImageUrls } from '../catalog/products.service';
import type {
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
import { formatDhakaDateTime } from './dhaka-time';
import { dhakaDayRange, phoneSearchDigits } from '../../common/search-filters';
import {
  fraudRiskSql,
  listFraudCheckColumns,
  type Tx,
  deletedBy,
  orderReasonSql,
  unitsRestockedSql,
} from './orders.sql';
import { giftUnitPrice, giftNote, createAtomicOrder, createManualOrder } from './order-placement';

/** Orders whose items are still taken from stock (cancelled when moved to trash). */
const ACTIVE_STOCK_STATUSES: ReadonlySet<string> = new Set([
  'pending',
  'confirmed',
  'processing',
  'shipped',
]);
const TRASH_NOTE = 'Moved to trash';

const statusName = (status: OrderStatus) => status.charAt(0).toUpperCase() + status.slice(1);

type BulkOutcome = { done: string } | { skipped: string };

/** Statuses in which products, discount and delivery charge can still be changed. */
const ITEM_EDITABLE_STATUSES: ReadonlySet<string> = new Set(['pending', 'confirmed', 'processing']);

@Injectable()
export class OrdersRepository {
  private readonly logger = new Logger(OrdersRepository.name);

  readonly createAtomicOrder = createAtomicOrder;
  readonly createManualOrder = createManualOrder;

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
