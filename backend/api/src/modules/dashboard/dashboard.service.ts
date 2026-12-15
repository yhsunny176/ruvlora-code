import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { dashboardRangeDates, type DashboardRange, type DashboardSummary } from '@ruvlora/shared';
import { db } from '../../database';
import { brands, orderItems, orders, products, productVariants } from '../../database/schema';
import { dhakaDayRange } from '../orders/orders-admin.mappers';
import { buildDashboardSummary, type DashboardRawData } from './dashboard.mappers';

const TOP_LIMIT = 5;

/** One row of the summary statement; every part is JSON built by Postgres. */
interface SummaryRow {
  statusRows: DashboardRawData['statusRows'] | null;
  customers: number | string | null;
  actions: DashboardRawData['actions'] | null;
  topProducts: DashboardRawData['topProducts'] | null;
  topBrands: DashboardRawData['topBrands'] | null;
  lowStock: DashboardRawData['lowStock'] | null;
}

@Injectable()
export class DashboardService {
  /**
   * Orders placed in the Dhaka-day range (trash excluded, same basis as the sales report),
   * plus range-independent action counts and stock alerts.
   *
   * Runs as ONE statement: the Supabase session pooler allows few clients, and the dashboard
   * asks for several ranges at once, so parallel queries per summary ran out of connections.
   */
  async getSummary(
    range: DashboardRange,
    includeRevenue: boolean,
    now: Date = new Date(),
  ): Promise<DashboardSummary> {
    const { from, to } = dashboardRangeDates(range, now);
    const { start, endExclusive } = dhakaDayRange(from, to);

    const result = await db.execute<Record<string, unknown>>(sql`
      with range_orders as (
        select o.id, o.status, o.total_amount, o.customer_phone, o.customer_id
        from ${orders} o
        where o.deleted_at is null
          and o.created_at >= ${start!.toISOString()}::timestamptz
          and o.created_at < ${endExclusive!.toISOString()}::timestamptz
      ),
      sold_items as (
        select oi.quantity, p.id as product_id, p.name as product_name,
               b.id as brand_id, b.name as brand_name
        from ${orderItems} oi
        join range_orders ro on ro.id = oi.order_id
        join ${productVariants} v on v.id = oi.variant_id
        join ${products} p on p.id = v.product_id
        left join ${brands} b on b.id = p.brand_id
        where ro.status not in ('cancelled', 'returned') and not oi.is_gift
      )
      select
        (select coalesce(json_agg(s), '[]'::json) from (
          select status, count(*)::int as orders, coalesce(sum(total_amount), 0)::text as amount
          from range_orders group by status
        ) s) as "statusRows",
        (select count(distinct customer_id)::int from range_orders) as "customers",
        (select json_build_object(
            'pending', count(*) filter (where o.status = 'pending'),
            'oldestPendingAt', min(o.created_at) filter (where o.status = 'pending'),
            'awaitingShipment', count(*) filter (where o.status in ('confirmed', 'processing')),
            'hasOrders', count(*) > 0,
            'lowStock', (select count(*) from ${productVariants} v
                         where v.is_active and v.stock_quantity > 0
                           and v.stock_quantity <= v.low_stock_threshold),
            'outOfStock', (select count(*) from ${productVariants} v
                           where v.is_active and v.stock_quantity <= 0))
          from ${orders} o where o.deleted_at is null) as "actions",
        (select coalesce(json_agg(t), '[]'::json) from (
          select product_id as id, product_name as name, sum(quantity)::int as units
          from sold_items group by product_id, product_name
          order by units desc, product_name asc limit ${TOP_LIMIT}
        ) t) as "topProducts",
        (select coalesce(json_agg(t), '[]'::json) from (
          select brand_id as id, brand_name as name, sum(quantity)::int as units
          from sold_items where brand_id is not null group by brand_id, brand_name
          order by units desc, brand_name asc limit ${TOP_LIMIT}
        ) t) as "topBrands",
        (select coalesce(json_agg(l), '[]'::json) from (
          select v.id as "variantId", v.sku, p.name as "productName", v.volume_ml as "volumeMl",
                 v.stock_quantity as "stockQuantity", v.low_stock_threshold as "lowStockThreshold"
          from ${productVariants} v join ${products} p on p.id = v.product_id
          where v.is_active and v.stock_quantity <= v.low_stock_threshold
          order by v.stock_quantity asc, p.name asc limit ${TOP_LIMIT}
        ) l) as "lowStock"
    `);

    const row = (result.rows[0] ?? {}) as unknown as SummaryRow;
    return buildDashboardSummary(
      { range, from, to },
      {
        statusRows: row.statusRows ?? [],
        customers: row.customers ?? 0,
        actions: row.actions ?? {
          pending: 0,
          oldestPendingAt: null,
          awaitingShipment: 0,
          hasOrders: false,
          lowStock: 0,
          outOfStock: 0,
        },
        topProducts: row.topProducts ?? [],
        topBrands: row.topBrands ?? [],
        lowStock: row.lowStock ?? [],
      },
      includeRevenue,
    );
  }
}
