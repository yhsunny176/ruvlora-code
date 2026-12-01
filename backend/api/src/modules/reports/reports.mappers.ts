import type {
  SalesReport,
  SalesReportGroupBy,
  SalesReportMetrics,
  SalesReportQuery,
  SalesReportRow,
} from '@ruvlora/shared';

/** One (group, status) bucket from SQL. Totals rows have no key/label. */
export interface SalesGroupStatusRow {
  key: string | null;
  label: string | null;
  status: string;
  orders: number | string;
  amount: number | string | null;
  units: number | string | null;
  discount: number | string | null;
}

const BOOKED = new Set(['confirmed', 'shipped']);
const toNumber = (value: number | string | null) => Number(value ?? 0) || 0;
const paisa = (value: number) => Math.round(value * 100) / 100;

/** Revenue = delivered only; booked = confirmed + shipped; RTO = returned / (delivered + returned). */
export function buildSalesMetrics(rows: readonly SalesGroupStatusRow[]): SalesReportMetrics {
  let deliveredOrders = 0;
  let revenue = 0;
  let units = 0;
  let discount = 0;
  let bookedOrders = 0;
  let bookedRevenue = 0;
  let returnedOrders = 0;

  for (const row of rows) {
    if (row.status === 'delivered') {
      deliveredOrders += toNumber(row.orders);
      revenue += toNumber(row.amount);
      units += toNumber(row.units);
      discount += toNumber(row.discount);
    } else if (BOOKED.has(row.status)) {
      bookedOrders += toNumber(row.orders);
      bookedRevenue += toNumber(row.amount);
    } else if (row.status === 'returned') {
      returnedOrders += toNumber(row.orders);
    }
  }

  const outcomes = deliveredOrders + returnedOrders;
  return {
    deliveredOrders,
    revenue: paisa(revenue),
    units,
    averageOrderValue: deliveredOrders > 0 ? paisa(revenue / deliveredOrders) : null,
    discount: paisa(discount),
    bookedOrders,
    bookedRevenue: paisa(bookedRevenue),
    returnedOrders,
    rtoRate: outcomes > 0 ? returnedOrders / outcomes : null,
  };
}

/** Every calendar day from `from` to `to`, inclusive (YYYY-MM-DD). */
export function dhakaDays(from: string, to: string): string[] {
  const days: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

const MISSING_LABEL: Record<SalesReportGroupBy, string> = {
  day: 'Unknown day',
  product: 'Unknown product',
  brand: 'No brand',
  zone: 'No zone',
};

export function buildSalesReport(
  query: SalesReportQuery,
  totalsRows: readonly SalesGroupStatusRow[],
  groupRows: readonly SalesGroupStatusRow[],
): SalesReport {
  const groups = new Map<string, { label: string; rows: SalesGroupStatusRow[] }>();
  for (const row of groupRows) {
    const key = row.key ?? 'none';
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { label: row.label ?? MISSING_LABEL[query.groupBy], rows: [row] });
  }

  let rows: SalesReportRow[];
  if (query.groupBy === 'day') {
    rows = dhakaDays(query.from, query.to).map((day) => ({
      key: day,
      label: day,
      ...buildSalesMetrics(groups.get(day)?.rows ?? []),
    }));
  } else {
    rows = [...groups.entries()]
      .map(([key, group]) => ({ key, label: group.label, ...buildSalesMetrics(group.rows) }))
      .sort(
        (a, b) =>
          b.revenue - a.revenue ||
          b.bookedRevenue - a.bookedRevenue ||
          a.label.localeCompare(b.label),
      );
  }

  return {
    from: query.from,
    to: query.to,
    groupBy: query.groupBy,
    totals: buildSalesMetrics(totalsRows),
    rows,
  };
}

const GROUP_HEADER: Record<SalesReportGroupBy, string> = {
  day: 'Day',
  product: 'Product',
  brand: 'Brand',
  zone: 'Delivery zone',
};

/** Quote when needed; prefix formula-looking text so spreadsheets don't run it. */
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) || safe !== value ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function metricCells(m: SalesReportMetrics): string[] {
  return [
    String(m.deliveredOrders),
    m.revenue.toFixed(2),
    String(m.units),
    m.averageOrderValue === null ? '' : m.averageOrderValue.toFixed(2),
    m.discount.toFixed(2),
    String(m.bookedOrders),
    m.bookedRevenue.toFixed(2),
    String(m.returnedOrders),
    m.rtoRate === null ? '' : (m.rtoRate * 100).toFixed(1),
  ];
}

/** The report's rows plus a totals line, CRLF line endings. */
export function salesReportCsv(report: SalesReport): string {
  const header = [
    GROUP_HEADER[report.groupBy],
    'Delivered orders',
    'Revenue (BDT)',
    'Units',
    'Average order value (BDT)',
    'Discount (BDT)',
    'Booked orders',
    'Booked revenue (BDT)',
    'Returned orders',
    'RTO rate (%)',
  ];
  const lines = [
    header.join(','),
    ...report.rows.map((row) => [csvCell(row.label), ...metricCells(row)].join(',')),
    ['Total', ...metricCells(report.totals)].join(','),
  ];
  return lines.join('\r\n');
}
