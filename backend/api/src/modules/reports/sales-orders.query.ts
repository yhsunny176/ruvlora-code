import { and, eq, gte, ilike, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import {
  OrderStatusEnum,
  type OrderStatus,
  type SalesOrderRow,
  type SalesOrdersQuery,
  type SalesOrdersReport,
} from '@ruvlora/shared';
import { coupons, deliveryZones, orderItems, orders } from '../../database/schema';
import { dhakaDayRange, phoneSearchDigits } from '../orders/orders-admin.mappers';

type Num = number | string | null;

/** One row of the rows statement (numeric columns arrive as strings). */
export interface SalesOrderRawRow {
  id: string;
  orderNumber: string;
  createdAt: Date | string;
  customerName: string;
  customerPhone: string;
  district: string | null;
  zoneName: string | null;
  couponCode: string | null;
  subtotal: Num;
  orderDiscount: Num;
  deliveryCharge: Num;
  total: Num;
  status: string;
  source: string;
  items: Array<{
    productName: string;
    variantLabel: string | null;
    volumeMl: number;
    sku: string;
    quantity: Num;
    unitPrice: Num;
    originalUnitPrice: Num;
    lineTotal: Num;
    /** Free gift: its worth is not a markdown. */
    isGift?: boolean;
  }> | null;
}

/** The totals statement's single row. */
export interface SalesOrdersTotalsRaw {
  orders: Num;
  units: Num;
  subtotal: Num;
  orderDiscount: Num;
  markdownDiscount: Num;
  deliveryCharge: Num;
  total: Num;
  statusCounts: Record<string, Num> | null;
  statusAmounts?: Record<string, Num> | null;
}

const toNumber = (value: Num) => Number(value ?? 0) || 0;
const paisa = (value: number) => Math.round(value * 100) / 100;

/** Filters shared by rows, totals and status counts: period, trash, source, zone, search. */
export function salesOrdersBaseWhere(query: SalesOrdersQuery): SQL {
  const { start, endExclusive } = dhakaDayRange(query.from, query.to);
  const conditions: SQL[] = [
    isNull(orders.deletedAt),
    gte(orders.createdAt, start!),
    lt(orders.createdAt, endExclusive!),
  ];
  if (query.source) conditions.push(eq(orders.source, query.source));
  if (query.zoneId) conditions.push(eq(orders.deliveryZoneId, query.zoneId));
  if (query.q) {
    const pattern = `%${query.q}%`;
    const searches = [
      ilike(orders.orderNumber, pattern),
      ilike(orders.customerName, pattern),
      ilike(orders.customerPhone, pattern),
    ];
    const digits = phoneSearchDigits(query.q);
    if (digits) searches.push(ilike(orders.customerPhone, `%${digits}%`));
    conditions.push(or(...searches)!);
  }
  return and(...conditions)!;
}

/** Page of orders with their item lines (one statement). */
export function salesOrdersRowsSql(
  base: SQL,
  statuses: readonly OrderStatus[],
  limit: number,
  offset: number,
): SQL {
  return sql`
    select
      ${orders.id} as "id",
      ${orders.orderNumber} as "orderNumber",
      ${orders.createdAt} as "createdAt",
      ${orders.customerName} as "customerName",
      ${orders.customerPhone} as "customerPhone",
      ${orders.deliveryDistrict} as "district",
      ${deliveryZones.name} as "zoneName",
      ${coupons.code} as "couponCode",
      ${orders.subtotalAmount} as "subtotal",
      ${orders.discountAmount} as "orderDiscount",
      ${orders.deliveryCharge} as "deliveryCharge",
      ${orders.totalAmount} as "total",
      ${orders.status} as "status",
      ${orders.source} as "source",
      coalesce((
        select json_agg(json_build_object(
          'productName', oi.product_name,
          'variantLabel', oi.variant_label,
          'volumeMl', oi.variant_volume_ml,
          'sku', oi.sku,
          'quantity', oi.quantity,
          'unitPrice', oi.unit_price,
          'originalUnitPrice', oi.original_unit_price,
          'lineTotal', oi.total_price,
          'isGift', oi.is_gift
        ) order by oi.product_name, oi.variant_volume_ml)
        from ${orderItems} oi where oi.order_id = ${orders.id}
      ), '[]'::json) as "items"
    from ${orders}
    left join ${deliveryZones} on ${deliveryZones.id} = ${orders.deliveryZoneId}
    left join ${coupons} on ${coupons.id} = ${orders.couponId}
    where ${base} and ${inArray(orders.status, [...statuses])}
    order by ${orders.createdAt} desc, ${orders.id} desc
    limit ${limit} offset ${offset}
  `;
}

/** Totals for every matching order plus per-status counts (status filter ignored). */
export function salesOrdersTotalsSql(base: SQL, statuses: readonly OrderStatus[]): SQL {
  return sql`
    with base as (
      select ${orders.id} as id, ${orders.status} as status,
             ${orders.subtotalAmount} as subtotal, ${orders.discountAmount} as order_discount,
             ${orders.deliveryCharge} as delivery_charge, ${orders.totalAmount} as total,
             (${inArray(orders.status, [...statuses])}) as picked
      from ${orders}
      where ${base}
    ),
    picked as (select * from base where picked),
    lines as (
      select oi.quantity, oi.unit_price, oi.original_unit_price, oi.is_gift
      from ${orderItems} oi join picked p on p.id = oi.order_id
    )
    select
      (select count(*)::int from picked) as "orders",
      (select coalesce(sum(quantity), 0)::int from lines) as "units",
      (select coalesce(sum(subtotal), 0)::text from picked) as "subtotal",
      (select coalesce(sum(order_discount), 0)::text from picked) as "orderDiscount",
      (select coalesce(sum(greatest(coalesce(original_unit_price, unit_price) - unit_price, 0) * quantity), 0)::text
         from lines where not is_gift) as "markdownDiscount",
      (select coalesce(sum(delivery_charge), 0)::text from picked) as "deliveryCharge",
      (select coalesce(sum(total), 0)::text from picked) as "total",
      (select coalesce(json_object_agg(status, n), '{}'::json)
         from (select status, count(*)::int as n from base group by status) s) as "statusCounts",
      (select coalesce(json_object_agg(status, amount), '{}'::json)
         from (select status, sum(total)::text as amount from base group by status) s) as "statusAmounts"
  `;
}

/** Shapes one order row; units and markdowns come from its item lines. */
export function toSalesOrderRow(raw: SalesOrderRawRow): SalesOrderRow {
  const items = (raw.items ?? []).map((item) => ({
    productName: item.productName,
    variantLabel: item.variantLabel,
    volumeMl: toNumber(item.volumeMl),
    sku: item.sku,
    quantity: toNumber(item.quantity),
    unitPrice: toNumber(item.unitPrice),
    originalUnitPrice: item.originalUnitPrice === null ? null : toNumber(item.originalUnitPrice),
    lineTotal: toNumber(item.lineTotal),
  }));
  const markdown = items.reduce(
    (sum, item, i) =>
      raw.items?.[i]?.isGift
        ? sum
        : sum +
          Math.max((item.originalUnitPrice ?? item.unitPrice) - item.unitPrice, 0) * item.quantity,
    0,
  );
  return {
    id: raw.id,
    orderNumber: raw.orderNumber,
    createdAt: new Date(raw.createdAt).toISOString(),
    customerName: raw.customerName,
    customerPhone: raw.customerPhone,
    district: raw.district,
    zoneName: raw.zoneName,
    items,
    units: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: toNumber(raw.subtotal),
    couponCode: raw.couponCode,
    orderDiscount: toNumber(raw.orderDiscount),
    markdownDiscount: paisa(markdown),
    deliveryCharge: toNumber(raw.deliveryCharge),
    total: toNumber(raw.total),
    status: OrderStatusEnum.parse(raw.status),
    source: raw.source as SalesOrderRow['source'],
  };
}

export function buildSalesOrdersReport(
  query: SalesOrdersQuery,
  statuses: readonly OrderStatus[],
  rows: readonly SalesOrderRawRow[],
  totals: SalesOrdersTotalsRaw | undefined,
): SalesOrdersReport {
  const statusCounts = Object.fromEntries(
    OrderStatusEnum.options.map((status) => [
      status,
      toNumber(totals?.statusCounts?.[status] ?? 0),
    ]),
  ) as SalesOrdersReport['statusCounts'];
  const statusAmounts = Object.fromEntries(
    OrderStatusEnum.options.map((status) => [
      status,
      paisa(toNumber(totals?.statusAmounts?.[status] ?? 0)),
    ]),
  ) as SalesOrdersReport['statusAmounts'];
  const orderCount = toNumber(totals?.orders ?? 0);
  return {
    from: query.from,
    to: query.to,
    statuses: [...statuses],
    items: rows.map(toSalesOrderRow),
    totals: {
      orders: orderCount,
      units: toNumber(totals?.units ?? 0),
      subtotal: paisa(toNumber(totals?.subtotal ?? 0)),
      orderDiscount: paisa(toNumber(totals?.orderDiscount ?? 0)),
      markdownDiscount: paisa(toNumber(totals?.markdownDiscount ?? 0)),
      deliveryCharge: paisa(toNumber(totals?.deliveryCharge ?? 0)),
      total: paisa(toNumber(totals?.total ?? 0)),
    },
    statusCounts,
    statusAmounts,
    meta: {
      page: query.page,
      limit: query.limit,
      total: orderCount,
      totalPages: Math.ceil(orderCount / query.limit),
    },
  };
}
