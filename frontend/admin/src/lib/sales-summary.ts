import type { SalesOrdersReport } from '@ruvlora/shared';

export interface Change {
  direction: 'up' | 'down' | 'flat';
  /** Whole percent; null when the previous period was zero. */
  percent: number | null;
}

/** Change from the previous period; null while the previous period is unknown. */
export function compareValues(current: number, previous: number | undefined): Change | null {
  if (previous === undefined) return null;
  if (previous === 0)
    return current === 0 ? { direction: 'flat', percent: 0 } : { direction: 'up', percent: null };
  const percent = Math.round((Math.abs(current - previous) / previous) * 100);
  if (current === previous) return { direction: 'flat', percent: 0 };
  return { direction: current > previous ? 'up' : 'down', percent };
}

export type SalesCardKey = 'orders' | 'revenue' | 'discounts' | 'collected';

export interface SalesCard {
  key: SalesCardKey;
  value: number;
  change: Change | null;
}

export interface SalesSummary {
  cards: SalesCard[];
  units: number;
  averageOrder: number | null;
  /** Discounts / gross goods value (charged subtotal + markdowns). */
  discountShare: number | null;
  orderDiscount: number;
  markdownDiscount: number;
  /** Pending + confirmed + processing + shipped order totals: still to be collected. */
  toCollect: number;
  extra: {
    deliveryCharge: number;
    cancelledOrders: number;
    cancelledAmount: number;
    returnedOrders: number;
    /** returned / (delivered + returned). */
    returnRate: number | null;
  };
}

/** Goods after every discount, without delivery charges (= subtotal - order discount). */
const revenueOf = (r: SalesOrdersReport): number =>
  Math.round((r.totals.total - r.totals.deliveryCharge) * 100) / 100;

const cardValues = (r: SalesOrdersReport): Record<SalesCardKey, number> => ({
  orders: r.totals.orders,
  revenue: revenueOf(r),
  discounts: r.totals.orderDiscount + r.totals.markdownDiscount,
  collected: r.statusAmounts.delivered,
});

/** Card figures for the period, compared with the previous period when it is loaded. */
export function summarizeSales(
  current: SalesOrdersReport,
  previous: SalesOrdersReport | undefined,
): SalesSummary {
  const now = cardValues(current);
  const before = previous ? cardValues(previous) : undefined;
  const keys: SalesCardKey[] = ['orders', 'revenue', 'discounts', 'collected'];
  const { totals, statusCounts, statusAmounts } = current;
  const gross = totals.subtotal + totals.markdownDiscount;
  const outcomes = statusCounts.delivered + statusCounts.returned;

  return {
    cards: keys.map((key) => ({
      key,
      value: now[key],
      change: compareValues(now[key], before?.[key]),
    })),
    units: totals.units,
    averageOrder: totals.orders > 0 ? Math.round(now.revenue / totals.orders) : null,
    discountShare: gross > 0 ? now.discounts / gross : null,
    orderDiscount: totals.orderDiscount,
    markdownDiscount: totals.markdownDiscount,
    toCollect:
      statusAmounts.pending +
      statusAmounts.confirmed +
      statusAmounts.processing +
      statusAmounts.shipped,
    extra: {
      deliveryCharge: totals.deliveryCharge,
      cancelledOrders: statusCounts.cancelled,
      cancelledAmount: statusAmounts.cancelled,
      returnedOrders: statusCounts.returned,
      returnRate: outcomes > 0 ? statusCounts.returned / outcomes : null,
    },
  };
}
