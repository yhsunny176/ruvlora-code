import { AdminReturnsSummarySchema, type AdminReturnsSummary } from '@ruvlora/shared';
import { adminApiFetch } from './query-client';
import { AdminOrdersDataError } from './admin-orders-client';

/** Returns & Cancellations page state, kept in the URL. */
export interface ReturnsPageParams {
  /** Calendar days in Asia/Dhaka, inclusive. */
  from?: string | undefined;
  to?: string | undefined;
  page?: number | undefined;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function parseReturnsUrl(search: URLSearchParams): ReturnsPageParams {
  const result: ReturnsPageParams = {};
  const from = search.get('from');
  if (from && ISO_DAY.test(from)) result.from = from;
  const to = search.get('to');
  if (to && ISO_DAY.test(to) && !(result.from && result.from > to)) result.to = to;
  const page = Number(search.get('page'));
  if (Number.isInteger(page) && page > 1) result.page = page;
  return result;
}

export function returnsHref(params: ReturnsPageParams): string {
  const qs = new URLSearchParams();
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  const search = qs.toString();
  return `/orders/returns${search ? `?${search}` : ''}`;
}

/** 0.25 -> "25%", 1/3 -> "33.3%", null -> "—". */
export function formatReturnRate(rate: number | null): string {
  if (rate === null) return '—';
  return `${Math.round(rate * 1000) / 10}%`;
}

export const returnsSummaryKey = (range: { from?: string | undefined; to?: string | undefined }) =>
  ['admin-orders', 'returns-summary', range.from ?? null, range.to ?? null] as const;

export async function getReturnsSummary(range: {
  from?: string | undefined;
  to?: string | undefined;
}): Promise<AdminReturnsSummary> {
  const qs = new URLSearchParams();
  if (range.from) qs.set('from', range.from);
  if (range.to) qs.set('to', range.to);
  const search = qs.toString();
  const data = await adminApiFetch<unknown>(
    `/admin/orders/returns-summary${search ? `?${search}` : ''}`,
  );
  const parsed = AdminReturnsSummarySchema.safeParse(data);
  if (parsed.success) return parsed.data;
  throw new AdminOrdersDataError('the returns summary', parsed.error.issues[0]?.message ?? '');
}
