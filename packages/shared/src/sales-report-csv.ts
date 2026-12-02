import type { SalesReport, SalesReportGroupBy, SalesReportMetrics } from './schemas/report';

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
