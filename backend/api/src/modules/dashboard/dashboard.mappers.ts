import {
  OrderStatusEnum,
  stockLevel,
  type DashboardRange,
  type DashboardSummary,
} from '@ruvlora/shared';

type Num = number | string | null;

/** Raw query results the dashboard summary is built from. */
export interface DashboardRawData {
  /** Orders placed in the range, grouped by current status. */
  statusRows: Array<{ status: string; orders: Num; amount: Num }>;
  customers: Num;
  actions: {
    pending: Num;
    oldestPendingAt: Date | string | null;
    awaitingShipment: Num;
    hasOrders: boolean;
    lowStock: Num;
    outOfStock: Num;
  };
  topProducts: Array<{ id: string; name: string; units: Num }>;
  topBrands: Array<{ id: string; name: string; units: Num }>;
  lowStock: Array<{
    variantId: string;
    sku: string;
    productName: string;
    volumeMl: number;
    stockQuantity: number;
    lowStockThreshold: number;
  }>;
}

const toNumber = (value: Num) => Number(value ?? 0) || 0;
const paisa = (value: number) => Math.round(value * 100) / 100;

function toIso(value: Date | string | null): string | null {
  if (value === null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Shapes the dashboard summary. Revenue (delivered totals) is only included when
 * `includeRevenue` is true (owner/manager); for staff the key is left out.
 */
export function buildDashboardSummary(
  dates: { range: DashboardRange; from: string; to: string },
  raw: DashboardRawData,
  includeRevenue: boolean,
): DashboardSummary {
  const statusCounts = Object.fromEntries(
    OrderStatusEnum.options.map((status) => [status, 0]),
  ) as DashboardSummary['statusCounts'];
  let orders = 0;
  let revenue = 0;

  for (const row of raw.statusRows) {
    const count = toNumber(row.orders);
    orders += count;
    const parsed = OrderStatusEnum.safeParse(row.status);
    if (parsed.success) statusCounts[parsed.data] += count;
    if (row.status === 'delivered') revenue += toNumber(row.amount);
  }

  const outcomes = statusCounts.delivered + statusCounts.returned;
  const rank = (rows: DashboardRawData['topProducts']) =>
    rows.map((row) => ({ id: row.id, name: row.name, units: toNumber(row.units) }));

  return {
    ...dates,
    orders,
    statusCounts,
    customers: toNumber(raw.customers),
    cancelRate: orders > 0 ? statusCounts.cancelled / orders : null,
    returnRate: outcomes > 0 ? statusCounts.returned / outcomes : null,
    ...(includeRevenue ? { revenue: paisa(revenue) } : {}),
    actions: {
      pending: toNumber(raw.actions.pending),
      oldestPendingAt: toIso(raw.actions.oldestPendingAt),
      awaitingShipment: toNumber(raw.actions.awaitingShipment),
      hasOrders: raw.actions.hasOrders === true,
      lowStock: toNumber(raw.actions.lowStock),
      outOfStock: toNumber(raw.actions.outOfStock),
    },
    topProducts: rank(raw.topProducts),
    topBrands: rank(raw.topBrands),
    lowStock: raw.lowStock.map((item) => ({
      ...item,
      level: stockLevel(item.stockQuantity, item.lowStockThreshold),
    })),
  };
}
