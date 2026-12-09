import {
  AdminOrderSortEnum,
  OrderSourceEnum,
  OrderStatusEnum,
  type OrderSource,
  type OrderStatus,
} from '@ruvlora/shared';
import {
  buildOrderListSearch,
  ORDER_RISK_FILTERS,
  type AdminOrderListParams,
  type OrderRiskFilter,
} from './admin-orders-client';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

/** Chip + dot colours; same tokens as the All Products stock chips. */
export const ORDER_STATUS_TONES: Record<OrderStatus, { chip: string; dot: string }> = {
  pending: { chip: 'bg-status-warning-bg text-status-warning-ink', dot: 'bg-btn-yellow' },
  confirmed: { chip: 'bg-status-info-bg text-status-info-ink', dot: 'bg-btn-blue' },
  processing: { chip: 'bg-status-info-bg text-status-info-ink', dot: 'bg-kpi-orange' },
  shipped: { chip: 'bg-status-info-bg text-status-info-ink', dot: 'bg-btn-purple' },
  delivered: { chip: 'bg-status-success-bg text-status-success-ink', dot: 'bg-status-success-ink' },
  returned: { chip: 'bg-status-danger-bg text-status-danger-ink', dot: 'bg-btn-red' },
  cancelled: { chip: 'bg-btn-gray text-walnut', dot: 'bg-muted' },
};

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  web: 'Website',
  phone: 'Phone',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  instagram: 'Instagram',
  walk_in: 'Walk-in',
  other: 'Other',
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads list filters from the URL. Invalid values are dropped one by one, so a bad
 * bookmark still opens the page instead of showing an error.
 */
export function parseOrderListUrl(search: URLSearchParams): AdminOrderListParams {
  const result: AdminOrderListParams = {};

  const q = search.get('q')?.trim();
  if (q) result.q = q.slice(0, 120);

  const statuses = [
    ...new Set(
      search
        .getAll('status')
        .flatMap((value) => value.split(','))
        .map((value) => value.trim())
        .filter((value): value is OrderStatus => OrderStatusEnum.safeParse(value).success),
    ),
  ];
  if (statuses.length) result.status = statuses;

  const from = search.get('from');
  if (from && ISO_DAY.test(from)) result.from = from;
  const to = search.get('to');
  if (to && ISO_DAY.test(to)) result.to = to;
  if (result.from && result.to && result.from > result.to) delete result.to;

  const zoneId = search.get('zoneId');
  if (zoneId && UUID.test(zoneId)) result.zoneId = zoneId;

  const source = OrderSourceEnum.safeParse(search.get('source'));
  if (source.success) result.source = source.data;

  const page = Number(search.get('page'));
  if (Number.isInteger(page) && page > 1) result.page = page;

  const sort = AdminOrderSortEnum.safeParse(search.get('sort'));
  if (sort.success && sort.data !== 'newest') result.sort = sort.data;

  const risk = search.get('risk');
  if (ORDER_RISK_FILTERS.includes(risk as OrderRiskFilter)) result.risk = risk as OrderRiskFilter;

  return result;
}

/** Statuses whose items are still taken from stock (trashing them cancels and restocks). */
export const STOCK_HOLDING_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'pending',
  'confirmed',
  'processing',
  'shipped',
]);

/** `/orders?…` for the given filters (page size is not kept in the URL). */
export function orderListHref(params: AdminOrderListParams): string {
  const { limit: _limit, ...rest } = params;
  return `/orders${buildOrderListSearch(rest)}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** "01/12/26, 12:30 am" in Bangladesh time. */
export function formatOrderDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso)).replace(/\s?(AM|PM)$/i, (m) => m.toLowerCase());
}
