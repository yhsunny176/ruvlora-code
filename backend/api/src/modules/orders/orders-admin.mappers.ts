import {
  OrderSourceEnum,
  OrderStatusEnum,
  type AdminOrderItemSummary,
  type AdminOrderListItem,
  type AdminOrderStatusCounts,
} from '@ruvlora/shared';

/** One row of the admin order list query (numeric columns arrive as strings). */
export interface AdminOrderListRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string;
  subtotalAmount: string;
  discountAmount: string;
  deliveryCharge: string;
  totalAmount: string;
  status: string;
  source: string;
  createdAt: Date;
  shippingMethod: string | null;
  items: AdminOrderItemSummary[] | null;
  totalQuantity: number | string | null;
  /** Σ (original − charged unit price) × qty for items where the original is known. */
  itemDiscount: string | number | null;
}

const toMoney = (value: string | number | null | undefined): number => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

export function toAdminOrderListItem(row: AdminOrderListRow): AdminOrderListItem {
  const items = row.items ?? [];
  const status = OrderStatusEnum.safeParse(row.status);
  const source = OrderSourceEnum.safeParse(row.source);
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerPhone: row.customerPhone,
    items,
    itemCount: items.length,
    totalQuantity: Number(row.totalQuantity ?? 0),
    subtotalAmount: toMoney(row.subtotalAmount),
    discountTotal: toMoney(toMoney(row.discountAmount) + toMoney(row.itemDiscount)),
    deliveryCharge: toMoney(row.deliveryCharge),
    totalAmount: toMoney(row.totalAmount),
    shippingMethod: row.shippingMethod,
    status: status.success ? status.data : 'pending',
    source: source.success ? source.data : 'web',
    createdAt: row.createdAt.toISOString(),
  };
}

export function buildStatusCounts(
  rows: ReadonlyArray<{ status: string; count: number }>,
): AdminOrderStatusCounts {
  const counts: AdminOrderStatusCounts = {
    all: 0,
    pending: 0,
    confirmed: 0,
    shipped: 0,
    delivered: 0,
    returned: 0,
    cancelled: 0,
  };
  for (const { status, count } of rows) {
    counts.all += count;
    const parsed = OrderStatusEnum.safeParse(status);
    if (parsed.success) counts[parsed.data] += count;
  }
  return counts;
}

/**
 * If the search looks like (part of) a Bangladesh phone number, return it in the stored
 * local form (01…): "+8801712" -> "01712". Needs at least 3 digits; otherwise null.
 */
export function phoneSearchDigits(search: string): string | null {
  const compact = search.replace(/[\s-]/g, '');
  if (!/^\+?\d{3,}$/.test(compact)) return null;
  return compact.replace(/^\+?880/, '0');
}

const DHAKA_OFFSET = '+06:00'; // Bangladesh has no daylight saving time.

/** Inclusive calendar days in Asia/Dhaka -> [start, endExclusive) instants. */
export function dhakaDayRange(
  from: string | undefined,
  to: string | undefined,
): { start: Date | null; endExclusive: Date | null } {
  const start = from ? new Date(`${from}T00:00:00${DHAKA_OFFSET}`) : null;
  let endExclusive: Date | null = null;
  if (to) {
    endExclusive = new Date(`${to}T00:00:00${DHAKA_OFFSET}`);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  }
  return { start, endExclusive };
}
