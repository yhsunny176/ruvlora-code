import {
  SALES_REPORT_MAX_DAYS,
  OrderSourceEnum,
  OrderStatusEnum,
  SALES_DEFAULT_STATUSES,
  SalesReportGroupByEnum,
  isRealIsoDay,
  resolveSalesPeriod,
  salesPeriodDays,
  todayInDhaka,
  type SalesPeriod,
  SalesOrdersReportSchema,
  SalesReportSchema,
  salesReportCsv,
  type OrderSource,
  type OrderStatus,
  type SalesOrdersReport,
  type SalesReport,
  type SalesReportGroupBy,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

/** Sales Report page state, kept in the URL. Days are Asia/Dhaka calendar days, inclusive. */
export interface SalesReportParams {
  from: string;
  to: string;
  groupBy: SalesReportGroupBy;
}

export const DEFAULT_SALES_RANGE_DAYS = 30;
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // Bangladesh has no daylight saving time.
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const GROUP_BY_LABELS: Record<SalesReportGroupBy, string> = {
  day: 'Day',
  product: 'Product',
  brand: 'Brand',
  zone: 'Delivery zone',
};

/** "By day" and the revenue chart only make sense when the period covers 2+ days. */
export const showsDailyTrend = (period: Pick<SalesPeriod, 'from' | 'to'>): boolean =>
  salesPeriodDays(period) > 1;

/** Breakdown tabs for a period: no "By day" on a single day. */
export function breakdownGroups(period: Pick<SalesPeriod, 'from' | 'to'>): SalesReportGroupBy[] {
  const all = SalesReportGroupByEnum.options;
  return showsDailyTrend(period) ? [...all] : all.filter((group) => group !== 'day');
}

/** The grouping actually shown: a single day grouped "by day" falls back to products. */
export function breakdownGroupBy(
  period: Pick<SalesPeriod, 'from' | 'to'>,
  groupBy: SalesReportGroupBy,
): SalesReportGroupBy {
  return breakdownGroups(period).includes(groupBy) ? groupBy : 'product';
}

export const RANGE_PRESETS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
] as const;

export function dhakaToday(now: Date = new Date()): string {
  return new Date(now.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

const isRealDay = (value: string | null): value is string =>
  value !== null && ISO_DAY.test(value) && shiftDay(value, 0) === value;

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;

/** The last `days` days up to and including today (Dhaka). */
export function salesRangePreset(
  days: number,
  now: Date = new Date(),
): { from: string; to: string } {
  const to = dhakaToday(now);
  return { from: shiftDay(to, -(days - 1)), to };
}

export function parseSalesReportUrl(
  search: URLSearchParams,
  now: Date = new Date(),
): SalesReportParams {
  const group = SalesReportGroupByEnum.safeParse(search.get('groupBy'));
  const groupBy = group.success ? group.data : 'day';
  const from = search.get('from');
  const to = search.get('to');
  if (
    isRealDay(from) &&
    isRealDay(to) &&
    from <= to &&
    daysBetween(from, to) <= SALES_REPORT_MAX_DAYS
  ) {
    return { from, to, groupBy };
  }
  return { ...salesRangePreset(DEFAULT_SALES_RANGE_DAYS, now), groupBy };
}

/** Sales Report page state from the redesigned period bar (daily / weekly / monthly / custom). */
export interface SalesPeriodState {
  period: SalesPeriod;
  /** Breakdown table grouping. */
  groupBy: SalesReportGroupBy;
  /** Orders table tab, search, filters and page (read with `parseSalesTableUrl`). */
  table?: SalesTableState | undefined;
}

const ISO_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Reads `?period=day&date=…`, `?period=week&date=…`, `?period=month&month=YYYY-MM` or
 * `?period=custom&from=…&to=…` (+ optional `groupBy`). Anything invalid falls back to today, daily.
 */
export function parseSalesPeriodUrl(
  search: URLSearchParams,
  now: Date = new Date(),
): SalesPeriodState {
  const group = SalesReportGroupByEnum.safeParse(search.get('groupBy'));
  const groupBy = group.success ? group.data : 'day';
  const today = todayInDhaka(now);
  const date = search.get('date');
  const anchor = isRealIsoDay(date) ? date : today;

  // Default: the current month (owner request 2026-12-08).
  let period: SalesPeriod = resolveSalesPeriod('month', today);
  switch (search.get('period')) {
    case 'day':
      period = resolveSalesPeriod('day', anchor);
      break;
    case 'week':
      period = resolveSalesPeriod('week', anchor);
      break;
    case 'month': {
      const month = search.get('month');
      period = resolveSalesPeriod('month', month && ISO_MONTH.test(month) ? `${month}-01` : today);
      break;
    }
    case 'custom': {
      const a = search.get('from');
      const b = search.get('to');
      if (isRealIsoDay(a) && isRealIsoDay(b)) {
        const [from, to] = a <= b ? [a, b] : [b, a];
        if (salesPeriodDays({ from, to }) <= SALES_REPORT_MAX_DAYS) {
          period = { kind: 'custom', from, to };
        }
      }
      break;
    }
  }
  return { period, groupBy };
}

/** URL for a period state; this month + by day is the bare page. */
export function salesPeriodHref(state: SalesPeriodState, now: Date = new Date()): string {
  const { period, groupBy } = state;
  const qs = new URLSearchParams();
  const isDefault =
    period.kind === 'month' && period.from === resolveSalesPeriod('month', todayInDhaka(now)).from;
  if (!isDefault) {
    qs.set('period', period.kind);
    if (period.kind === 'day' || period.kind === 'week') qs.set('date', period.from);
    if (period.kind === 'month') qs.set('month', period.from.slice(0, 7));
    if (period.kind === 'custom') {
      qs.set('from', period.from);
      qs.set('to', period.to);
    }
  }
  if (groupBy !== 'day') qs.set('groupBy', groupBy);
  const table = state.table;
  if (table) {
    if (table.view !== 'sales') qs.set('view', table.view);
    if (table.q) qs.set('q', table.q);
    if (table.source) qs.set('source', table.source);
    if (table.zoneId) qs.set('zone', table.zoneId);
    if (table.page > 1) qs.set('page', String(table.page));
  }
  const text = qs.toString();
  return text ? `/sales/reports?${text}` : '/sales/reports';
}

const reportQuery = (params: SalesReportParams, omitDefaultGroup: boolean): string => {
  const qs = new URLSearchParams({ from: params.from, to: params.to });
  if (!omitDefaultGroup || params.groupBy !== 'day') qs.set('groupBy', params.groupBy);
  return qs.toString();
};

export function salesReportHref(params: SalesReportParams): string {
  return `/sales/reports?${reportQuery(params, true)}`;
}

export const salesReportKeys = {
  report: (params: SalesReportParams) =>
    ['admin', 'reports', 'sales', params.from, params.to, params.groupBy] as const,
};

export async function getSalesReport(params: SalesReportParams): Promise<SalesReport> {
  const data = await adminApiFetch<unknown>(`/admin/reports/sales?${reportQuery(params, false)}`);
  const parsed = SalesReportSchema.safeParse(data);
  if (parsed.success) return parsed.data;
  throw new Error('The server sent the sales report in an unexpected format.');
}

export function salesReportFilename(report: SalesReport): string {
  return `ruvlora-sales-by-${report.groupBy}-${report.from}-to-${report.to}.csv`;
}

const UTF8_BOM = String.fromCharCode(0xfeff);

/** Same file as the API's `/admin/reports/sales/export`, built from the loaded report. */
export function downloadSalesReportCsv(report: SalesReport): void {
  // BOM so Excel reads ৳ and Bangla names as UTF-8.
  const blob = new Blob([`${UTF8_BOM}${salesReportCsv(report)}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = salesReportFilename(report);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 0.25 -> "25%", 1/3 -> "33.3%", null -> "—". */
export function formatRate(rate: number | null): string {
  if (rate === null) return '—';
  return `${Math.round(rate * 1000) / 10}%`;
}

/** "2026-11-05" -> "5 Nov". */
export function formatShortDay(day: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));
}

// ---------------------------------------------------------------------------
// Order-level sales rows (GET /admin/reports/sales/orders)
// ---------------------------------------------------------------------------

export interface SalesOrdersParams {
  from: string;
  to: string;
  /** Omitted = the API default (every status except cancelled). */
  status?: readonly OrderStatus[] | undefined;
  source?: OrderSource | undefined;
  zoneId?: string | undefined;
  q?: string | undefined;
  page: number;
  limit: number;
}

export function salesOrdersSearch(params: SalesOrdersParams): string {
  const qs = new URLSearchParams({ from: params.from, to: params.to });
  if (params.status?.length) qs.set('status', params.status.join(','));
  if (params.source) qs.set('source', params.source);
  if (params.zoneId) qs.set('zoneId', params.zoneId);
  const q = params.q?.trim();
  if (q) qs.set('q', q);
  qs.set('page', String(params.page));
  qs.set('limit', String(params.limit));
  return `?${qs.toString()}`;
}

export const salesOrdersKeys = {
  all: ['admin', 'reports', 'sales-orders'] as const,
  list: (params: SalesOrdersParams) => ['admin', 'reports', 'sales-orders', params] as const,
};

export async function getSalesOrders(params: SalesOrdersParams): Promise<SalesOrdersReport> {
  const data = await adminApiFetch<unknown>(
    `/admin/reports/sales/orders${salesOrdersSearch(params)}`,
  );
  const parsed = SalesOrdersReportSchema.safeParse(data);
  if (parsed.success) return parsed.data;
  throw new Error('The server sent the sales orders in an unexpected format.');
}

// ---------------------------------------------------------------------------
// Orders table state (status tab, search, filters, page), kept in the URL
// ---------------------------------------------------------------------------

export const SALES_ORDERS_PAGE_SIZE = 50;

export type SalesView = 'sales' | 'all' | 'pending' | 'in_progress' | 'delivered' | 'lost';

/** Status tabs; `sales` is the API default (every placed order except cancelled). */
export const SALES_VIEWS: ReadonlyArray<{
  view: SalesView;
  label: string;
  statuses: readonly OrderStatus[] | undefined;
}> = [
  { view: 'sales', label: 'Sales', statuses: undefined },
  { view: 'all', label: 'All', statuses: OrderStatusEnum.options },
  { view: 'pending', label: 'Pending', statuses: ['pending'] },
  {
    view: 'in_progress',
    label: 'In progress',
    statuses: ['confirmed', 'processing', 'shipped'],
  },
  { view: 'delivered', label: 'Delivered', statuses: ['delivered'] },
  { view: 'lost', label: 'Cancelled & Returned', statuses: ['cancelled', 'returned'] },
];

export interface SalesTableState {
  view: SalesView;
  q?: string | undefined;
  source?: OrderSource | undefined;
  zoneId?: string | undefined;
  page: number;
}

export const SALES_TABLE_DEFAULT: SalesTableState = { view: 'sales', page: 1 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads `view`, `q`, `source`, `zone`, `page`; bad values are dropped one by one. */
export function parseSalesTableUrl(search: URLSearchParams): SalesTableState {
  const state: SalesTableState = { ...SALES_TABLE_DEFAULT };
  const view = SALES_VIEWS.find((v) => v.view === search.get('view'));
  if (view) state.view = view.view;
  const q = search.get('q')?.trim();
  if (q) state.q = q.slice(0, 100);
  const source = OrderSourceEnum.safeParse(search.get('source'));
  if (source.success) state.source = source.data;
  const zone = search.get('zone');
  if (zone && UUID.test(zone)) state.zoneId = zone;
  const page = Number(search.get('page'));
  if (Number.isInteger(page) && page > 1 && page <= 10_000) state.page = page;
  return state;
}

const viewStatuses = (view: SalesView): readonly OrderStatus[] | undefined =>
  SALES_VIEWS.find((v) => v.view === view)?.statuses;

/** API params for the orders table. */
export function salesTableParams(
  period: { from: string; to: string },
  table: SalesTableState,
): SalesOrdersParams {
  const params: SalesOrdersParams = {
    from: period.from,
    to: period.to,
    page: table.page,
    limit: SALES_ORDERS_PAGE_SIZE,
  };
  const status = viewStatuses(table.view);
  if (status) params.status = status;
  if (table.q) params.q = table.q;
  if (table.source) params.source = table.source;
  if (table.zoneId) params.zoneId = table.zoneId;
  return params;
}

/** Orders in a tab, from the report's per-status counts. */
export function salesViewCount(
  view: SalesView,
  counts: Partial<Record<OrderStatus, number>>,
): number {
  const statuses = viewStatuses(view) ?? SALES_DEFAULT_STATUSES;
  return statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
}
