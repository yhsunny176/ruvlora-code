import { NotFoundException } from '@nestjs/common';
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
import { findCustomerIdByPhone } from '../customers/customer-contacts';
import {
  orders,
  orderItems,
  orderStatusHistory,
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
  toLocalBdPhone,
  DEFAULT_FRAUD_CHECK_SETTINGS,
  invoiceDataFromOrder,
  type InvoiceData,
} from '@ruvlora/shared';
import { loadPrimaryImageUrls } from '../catalog/products.service';
import type {
  AdminOrderDetail,
  AdminOrderListQuery,
  AdminOrderListResponse,
  AdminNewOrders,
  AdminReturnsSummary,
  AdminReturnsSummaryQuery,
  FraudCheckSettings,
} from '@ruvlora/shared';
import {
  buildReturnsSummary,
  buildStatusCounts,
  toAdminOrderDetail,
  toAdminOrderListItem,
  type AdminOrderListRow,
  type ReturnsSummaryRow,
} from './orders-admin.mappers';
import { dhakaDayRange, phoneSearchDigits } from '../../common/search-filters';
import {
  fraudRiskSql,
  listFraudCheckColumns,
  deletedBy,
  orderReasonSql,
  unitsRestockedSql,
} from './orders.sql';

/**
 * Customer details and past orders for a phone (manual order form autofill). Orders count for
 * the person, across all their numbers.
 */
export async function lookupCustomer(phone: string) {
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
export async function searchVariantsForOrder(q: string) {
  const term = q.trim();
  if (term.length < 2) return { items: [] };
  const pattern = `%${term}%`;
  return loadOrderVariants(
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
export async function variantsForOrderByIds(ids: readonly string[]) {
  if (ids.length === 0) return { items: [] };
  return loadOrderVariants(inArray(productVariants.id, [...ids]), ids.length);
}

async function loadOrderVariants(where: SQL, limit: number) {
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

export async function listAdminOrders(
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
export async function getReturnsSummary(
  query: AdminReturnsSummaryQuery,
): Promise<AdminReturnsSummary> {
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
export async function countNewOrders(
  since: Date | undefined,
  now: Date = new Date(),
): Promise<AdminNewOrders> {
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
    latestAt: count > 0 && latest && !Number.isNaN(latest.getTime()) ? latest.toISOString() : null,
    serverTime,
  };
}

/** Current status of an order for the storefront tracker (trashed orders included). */
export async function findOrderStatus(
  orderNumber: string,
): Promise<{ status: string; updatedAt: Date } | null> {
  const [row] = await db
    .select({ status: orders.status, updatedAt: orders.updatedAt })
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);
  return row ?? null;
}

/** Invoice data for one order, built exactly like the admin invoice (risk settings don't affect it). */
export async function getInvoiceData(orderId: string): Promise<InvoiceData> {
  return invoiceDataFromOrder(await getAdminOrderDetail(orderId, DEFAULT_FRAUD_CHECK_SETTINGS));
}

export async function getAdminOrderDetail(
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
