import {
  OrderSourceEnum,
  OrderStatusEnum,
  type AdminOrderDetail,
  type AdminOrderItemSummary,
  type AdminOrderListItem,
  type AdminOrderStatusCounts,
  type AdminReturnsSummary,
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
  deletedAt?: Date | null;
  shippingMethod: string | null;
  items: AdminOrderItemSummary[] | null;
  totalQuantity: number | string | null;
  /** Σ (original − charged unit price) × qty for items where the original is known. */
  itemDiscount: string | number | null;
  /** Cancel reason / return note (cancelled and returned orders only). */
  reason?: string | null;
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
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    reason: row.reason?.trim() || null,
  };
}

export function buildStatusCounts(
  rows: ReadonlyArray<{ status: string; count: number }>,
): AdminOrderStatusCounts {
  const counts: AdminOrderStatusCounts = {
    all: 0,
    pending: 0,
    confirmed: 0,
    processing: 0,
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

/** One cancelled or returned order for the returns summary. */
export interface ReturnsSummaryRow {
  status: string;
  reason: string | null;
  unitsRestocked: number | string | null;
}

const NO_REASON = 'No reason given';
const TOP_REASONS = 5;

/**
 * Totals for the Returns & Cancellations page. Reasons are grouped ignoring case and extra
 * spaces (the first spelling seen is shown); return rate = returned / (delivered + returned).
 */
export function buildReturnsSummary(
  rows: readonly ReturnsSummaryRow[],
  delivered: number,
): AdminReturnsSummary {
  let cancelled = 0;
  let returned = 0;
  let unitsRestocked = 0;
  const reasons = new Map<string, { reason: string; count: number }>();

  for (const row of rows) {
    if (row.status === 'cancelled') cancelled += 1;
    else if (row.status === 'returned') returned += 1;
    else continue;

    unitsRestocked += Number(row.unitsRestocked ?? 0) || 0;
    const label = (row.reason ?? '').replace(/\s+/g, ' ').trim() || NO_REASON;
    const key = label.toLowerCase();
    const entry = reasons.get(key);
    if (entry) entry.count += 1;
    else reasons.set(key, { reason: label, count: 1 });
  }

  const outcomes = delivered + returned;
  return {
    cancelled,
    returned,
    delivered,
    returnRate: outcomes > 0 ? returned / outcomes : null,
    unitsRestocked,
    topReasons: [...reasons.values()]
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
      .slice(0, TOP_REASONS),
  };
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

/** Raw rows that make up one admin order detail. */
export interface AdminOrderDetailRows {
  order: {
    id: string;
    orderNumber: string;
    customerName: string;
    customerEmail: string | null;
    customerPhone: string;
    deliveryAddress: string;
    deliveryCity: string;
    deliveryDistrict?: string | null;
    deliveryZoneId: string | null;
    deliveryCharge: string;
    subtotalAmount: string;
    discountAmount: string;
    totalAmount: string;
    paymentMethod: string;
    status: string;
    source: string;
    createdByAdminId: string | null;
    cancelReason: string | null;
    adminNotes: string | null;
    courierNotes: string | null;
    ipAddress: string | null;
    turnstileVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
    deletedAt?: Date | null;
    deletedByAdminId?: string | null;
  };
  zone: { id: string; name: string; charge: string } | null;
  createdByName: string | null;
  deletedByName?: string | null;
  items: ReadonlyArray<{
    id: string;
    variantId: string;
    productName: string;
    variantLabel: string | null;
    variantVolumeMl: number;
    sku: string;
    unitPrice: string;
    originalUnitPrice: string | null;
    quantity: number;
    totalPrice: string;
    /** Primary product image; looked up separately, null when the product has none. */
    image: string | null;
  }>;
  history: ReadonlyArray<{
    id: string;
    fromStatus: string;
    toStatus: string;
    note: string | null;
    changedByAdminId: string | null;
    changedByName: string | null;
    createdAt: Date;
  }>;
  /** Orders on the same phone, grouped by status (includes this order). */
  phoneStatusCounts: ReadonlyArray<{ status: string; count: number }>;
}

export function toAdminOrderDetail(rows: AdminOrderDetailRows): AdminOrderDetail {
  const { order } = rows;
  const items = rows.items.map((item) => ({
    id: item.id,
    variantId: item.variantId,
    productName: item.productName,
    variantLabel: item.variantLabel ?? `${item.variantVolumeMl} ml`,
    sku: item.sku,
    volumeMl: item.variantVolumeMl,
    unitPrice: toMoney(item.unitPrice),
    originalUnitPrice: item.originalUnitPrice === null ? null : toMoney(item.originalUnitPrice),
    quantity: item.quantity,
    totalPrice: toMoney(item.totalPrice),
    image: item.image,
  }));
  const itemDiscount = items.reduce(
    (sum, item) =>
      item.originalUnitPrice === null
        ? sum
        : sum + Math.max(0, item.originalUnitPrice - item.unitPrice) * item.quantity,
    0,
  );
  const { items: _summary, ...summary } = toAdminOrderListItem({
    ...order,
    shippingMethod: rows.zone?.name ?? null,
    items: [],
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    itemDiscount,
  });
  const phone = buildStatusCounts(rows.phoneStatusCounts);

  return {
    ...summary,
    itemCount: items.length,
    deliveryAddress: order.deliveryAddress,
    deliveryCity: order.deliveryCity,
    deliveryDistrict: order.deliveryDistrict ?? null,
    zone: rows.zone
      ? { id: rows.zone.id, name: rows.zone.name, charge: toMoney(rows.zone.charge) }
      : null,
    paymentMethod: 'COD',
    cancelReason: order.cancelReason,
    adminNotes: order.adminNotes,
    courierNotes: order.courierNotes,
    ipAddress: order.ipAddress,
    turnstileVerified: order.turnstileVerified,
    createdBy: order.createdByAdminId
      ? { id: order.createdByAdminId, name: rows.createdByName }
      : null,
    updatedAt: order.updatedAt.toISOString(),
    deletedBy: order.deletedByAdminId
      ? { id: order.deletedByAdminId, name: rows.deletedByName ?? null }
      : null,
    items,
    statusHistory: rows.history.map((entry) => ({
      ...entry,
      createdAt: entry.createdAt.toISOString(),
    })),
    phoneHistory: {
      total: phone.all,
      delivered: phone.delivered,
      returned: phone.returned,
      cancelled: phone.cancelled,
    },
  };
}
