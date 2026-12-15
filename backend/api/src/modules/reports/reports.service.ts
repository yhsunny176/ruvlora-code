import { Injectable } from '@nestjs/common';
import { and, eq, gte, isNull, lt, sql, type SQL } from 'drizzle-orm';
import {
  SALES_DEFAULT_STATUSES,
  type SalesOrdersQuery,
  type SalesOrdersReport,
  type SalesReport,
  type SalesReportQuery,
} from '@ruvlora/shared';
import { db } from '../../database';
import {
  brands,
  deliveryZones,
  orderItems,
  orders,
  products,
  productVariants,
} from '../../database/schema';
import { dhakaDayRange } from '../orders/orders-admin.mappers';
import { buildSalesReport, type SalesGroupStatusRow } from './reports.mappers';
import {
  buildSalesOrdersReport,
  salesOrdersBaseWhere,
  salesOrdersRowsSql,
  salesOrdersTotalsSql,
  type SalesOrderRawRow,
  type SalesOrdersTotalsRaw,
} from './sales-orders.query';
import { qualifiedOrderId } from '../../common/qualified-order-id';

/** Units in one order. */
const orderUnitsSql = sql<number>`(
  select coalesce(sum(oi.quantity), 0) from ${orderItems} oi where oi.order_id = ${qualifiedOrderId}
)`;
/** Coupon/manual discount on the order plus product markdowns on its items. */
const orderDiscountSql = sql<string>`${orders.discountAmount} + (
  select coalesce(sum(greatest(coalesce(oi.original_unit_price, oi.unit_price) - oi.unit_price, 0) * oi.quantity), 0)
  from ${orderItems} oi where oi.order_id = ${qualifiedOrderId} and not oi.is_gift
)`;

const orderMetrics = {
  status: orders.status,
  orders: sql<number>`count(*)::int`,
  // Revenue excludes delivery charges: order total - delivery = goods after every discount.
  amount: sql<string>`coalesce(sum(${orders.totalAmount} - ${orders.deliveryCharge}), 0)`,
  units: sql<number>`coalesce(sum(${orderUnitsSql}), 0)::int`,
  discount: sql<string>`coalesce(sum(${orderDiscountSql}), 0)`,
};

const itemMetrics = {
  status: orders.status,
  orders: sql<number>`count(distinct ${orders.id})::int`,
  amount: sql<string>`coalesce(sum(${orderItems.unitPrice} * ${orderItems.quantity}), 0)`,
  units: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
  // A gift's worth (original price, sold at 0) is not a discount.
  discount: sql<string>`coalesce(sum(greatest(coalesce(${orderItems.originalUnitPrice}, ${orderItems.unitPrice}) - ${orderItems.unitPrice}, 0) * ${orderItems.quantity}) filter (where not ${orderItems.isGift}), 0)`,
};

const dhakaDaySql = sql<string>`to_char(${orders.createdAt} at time zone 'Asia/Dhaka', 'YYYY-MM-DD')`;

@Injectable()
export class ReportsService {
  /**
   * One row per order placed in the Dhaka-day range (trash excluded), newest first, with item
   * lines, plus totals over every matching order. Two statements: rows and totals.
   */
  async getSalesOrders(query: SalesOrdersQuery): Promise<SalesOrdersReport> {
    const statuses = query.status ?? [...SALES_DEFAULT_STATUSES];
    const base = salesOrdersBaseWhere(query);
    const offset = (query.page - 1) * query.limit;
    const [rows, totals] = await Promise.all([
      db.execute<Record<string, unknown>>(salesOrdersRowsSql(base, statuses, query.limit, offset)),
      db.execute<Record<string, unknown>>(salesOrdersTotalsSql(base, statuses)),
    ]);
    return buildSalesOrdersReport(
      query,
      statuses,
      rows.rows as unknown as SalesOrderRawRow[],
      totals.rows[0] as unknown as SalesOrdersTotalsRaw | undefined,
    );
  }

  /**
   * Orders placed in the Dhaka-day range (same basis as the All Orders date filter, trashed
   * orders excluded), split by status and grouped as asked.
   */
  async getSalesReport(query: SalesReportQuery): Promise<SalesReport> {
    const { start, endExclusive } = dhakaDayRange(query.from, query.to);
    const conditions: SQL[] = [isNull(orders.deletedAt)];
    if (start) conditions.push(gte(orders.createdAt, start));
    if (endExclusive) conditions.push(lt(orders.createdAt, endExclusive));
    const where = and(...conditions);

    const totalsQuery = db
      .select({ key: sql<null>`null`, label: sql<null>`null`, ...orderMetrics })
      .from(orders)
      .where(where)
      .groupBy(orders.status);

    const [totalsRows, groupRows] = await Promise.all([totalsQuery, this.groupQuery(query, where)]);
    return buildSalesReport(
      query,
      totalsRows as SalesGroupStatusRow[],
      groupRows as SalesGroupStatusRow[],
    );
  }

  private groupQuery(query: SalesReportQuery, where: SQL | undefined) {
    switch (query.groupBy) {
      case 'day':
        return db
          .select({ key: dhakaDaySql, label: dhakaDaySql, ...orderMetrics })
          .from(orders)
          .where(where)
          .groupBy(dhakaDaySql, orders.status);
      case 'zone':
        return db
          .select({
            key: sql<string | null>`${orders.deliveryZoneId}::text`,
            label: deliveryZones.name,
            ...orderMetrics,
          })
          .from(orders)
          .leftJoin(deliveryZones, eq(orders.deliveryZoneId, deliveryZones.id))
          .where(where)
          .groupBy(orders.deliveryZoneId, deliveryZones.name, orders.status);
      case 'product':
        return db
          .select({ key: sql<string>`${products.id}::text`, label: products.name, ...itemMetrics })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(where)
          .groupBy(products.id, products.name, orders.status);
      case 'brand':
        return db
          .select({
            key: sql<string | null>`${brands.id}::text`,
            label: brands.name,
            ...itemMetrics,
          })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
          .innerJoin(products, eq(productVariants.productId, products.id))
          .leftJoin(brands, eq(products.brandId, brands.id))
          .where(where)
          .groupBy(brands.id, brands.name, orders.status);
    }
  }
}
