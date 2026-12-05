import { Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gte, isNull, lt, notInArray, sql } from 'drizzle-orm';
import { dashboardRangeDates, type DashboardRange, type DashboardSummary } from '@ruvlora/shared';
import { db } from '../../database';
import { brands, orderItems, orders, products, productVariants } from '../../database/schema';
import { dhakaDayRange } from '../orders/orders-admin.mappers';
import { buildDashboardSummary } from './dashboard.mappers';

const TOP_LIMIT = 5;
/** Orders that did not (or will not) turn into a sale. */
const NOT_SOLD = ['cancelled', 'returned'];

const lowOrOutSql = sql`${productVariants.stockQuantity} <= ${productVariants.lowStockThreshold}`;

@Injectable()
export class DashboardService {
  /**
   * Orders placed in the Dhaka-day range (trash excluded, same basis as the sales report),
   * plus range-independent action counts and stock alerts.
   */
  async getSummary(
    range: DashboardRange,
    includeRevenue: boolean,
    now: Date = new Date(),
  ): Promise<DashboardSummary> {
    const { from, to } = dashboardRangeDates(range, now);
    const { start, endExclusive } = dhakaDayRange(from, to);
    const inRange = and(
      isNull(orders.deletedAt),
      gte(orders.createdAt, start!),
      lt(orders.createdAt, endExclusive!),
    );
    const soldInRange = and(inRange, notInArray(orders.status, NOT_SOLD));
    const unitsSql = sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`;

    const [statusRows, customerRows, pendingRows, stockRows, topProducts, topBrands, lowStock] =
      await Promise.all([
        db
          .select({
            status: orders.status,
            orders: sql<number>`count(*)::int`,
            amount: sql<string>`coalesce(sum(${orders.totalAmount}), 0)`,
          })
          .from(orders)
          .where(inRange)
          .groupBy(orders.status),
        db
          .select({ customers: sql<number>`count(distinct ${orders.customerPhone})::int` })
          .from(orders)
          .where(inRange),
        db
          .select({
            pending: sql<number>`count(*) filter (where ${orders.status} = 'pending')::int`,
            oldestPendingAt: sql<
              Date | string | null
            >`min(${orders.createdAt}) filter (where ${orders.status} = 'pending')`,
            awaitingShipment: sql<number>`count(*) filter (where ${orders.status} = 'confirmed')::int`,
          })
          .from(orders)
          .where(isNull(orders.deletedAt)),
        db
          .select({
            lowStock: sql<number>`count(*) filter (where ${productVariants.stockQuantity} > 0 and ${lowOrOutSql})::int`,
            outOfStock: sql<number>`count(*) filter (where ${productVariants.stockQuantity} <= 0)::int`,
          })
          .from(productVariants)
          .where(eq(productVariants.isActive, true)),
        db
          .select({ id: products.id, name: products.name, units: unitsSql })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(soldInRange)
          .groupBy(products.id, products.name)
          .orderBy(desc(unitsSql), asc(products.name))
          .limit(TOP_LIMIT),
        db
          .select({ id: brands.id, name: brands.name, units: unitsSql })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
          .innerJoin(products, eq(productVariants.productId, products.id))
          .innerJoin(brands, eq(products.brandId, brands.id))
          .where(soldInRange)
          .groupBy(brands.id, brands.name)
          .orderBy(desc(unitsSql), asc(brands.name))
          .limit(TOP_LIMIT),
        db
          .select({
            variantId: productVariants.id,
            sku: productVariants.sku,
            productName: products.name,
            volumeMl: productVariants.volumeMl,
            stockQuantity: productVariants.stockQuantity,
            lowStockThreshold: productVariants.lowStockThreshold,
          })
          .from(productVariants)
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(and(eq(productVariants.isActive, true), lowOrOutSql))
          .orderBy(asc(productVariants.stockQuantity), asc(products.name))
          .limit(TOP_LIMIT),
      ]);

    const pending = pendingRows[0];
    const stock = stockRows[0];
    return buildDashboardSummary(
      { range, from, to },
      {
        statusRows,
        customers: customerRows[0]?.customers ?? 0,
        actions: {
          pending: pending?.pending ?? 0,
          oldestPendingAt: pending?.oldestPendingAt ?? null,
          awaitingShipment: pending?.awaitingShipment ?? 0,
          lowStock: stock?.lowStock ?? 0,
          outOfStock: stock?.outOfStock ?? 0,
        },
        topProducts,
        topBrands,
        lowStock,
      },
      includeRevenue,
    );
  }
}
