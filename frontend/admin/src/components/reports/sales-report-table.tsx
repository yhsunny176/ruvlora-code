import * as React from 'react';
import type { SalesReport, SalesReportMetrics } from '@ruvlora/shared';
import { GROUP_BY_LABELS, formatRate, formatShortDay } from '@/lib/admin-reports-client';
import { cn, formatBdt } from '@/lib/utils';

const COLUMNS: ReadonlyArray<{
  label: string;
  value: (m: SalesReportMetrics) => string;
}> = [
  { label: 'Delivered', value: (m) => String(m.deliveredOrders) },
  { label: 'Revenue', value: (m) => formatBdt(m.revenue) },
  { label: 'Units', value: (m) => String(m.units) },
  {
    label: 'Avg. Order',
    value: (m) => (m.averageOrderValue === null ? '—' : formatBdt(m.averageOrderValue)),
  },
  { label: 'Discount', value: (m) => formatBdt(m.discount) },
  { label: 'Booked', value: (m) => String(m.bookedOrders) },
  { label: 'Booked Value', value: (m) => formatBdt(m.bookedRevenue) },
  { label: 'Returned', value: (m) => String(m.returnedOrders) },
  { label: 'RTO Rate', value: (m) => formatRate(m.rtoRate) },
];

const isEmpty = (m: SalesReportMetrics) =>
  m.deliveredOrders + m.bookedOrders + m.returnedOrders === 0;

/** One row per day / product / brand / zone plus a totals row (All Products table style). */
export function SalesReportTable({ report }: { report: SalesReport }): React.JSX.Element {
  const itemLevel = report.groupBy === 'product' || report.groupBy === 'brand';
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
        <caption className="sr-only">
          Sales by {GROUP_BY_LABELS[report.groupBy].toLowerCase()}, {report.from} to {report.to}
        </caption>
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm font-semibold">
            <th scope="col" className="py-3.5 pr-3 pl-4">
              {GROUP_BY_LABELS[report.groupBy]}
            </th>
            {COLUMNS.map((column) => (
              <th key={column.label} scope="col" className="px-3 py-3.5 text-right">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {report.rows.map((row) => (
            <tr
              key={row.key}
              className={cn(
                'hover:bg-linen/60 transition-colors duration-150',
                isEmpty(row) && 'text-muted',
              )}
            >
              <th scope="row" className="text-espresso py-3 pr-3 pl-4 font-medium">
                {report.groupBy === 'day' ? formatShortDay(row.key) : row.label}
              </th>
              {COLUMNS.map((column) => (
                <td
                  key={column.label}
                  className={cn(
                    'px-3 py-3 text-right whitespace-nowrap tabular-nums',
                    isEmpty(row) ? 'text-muted' : 'text-espresso',
                  )}
                >
                  {column.value(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-strong bg-linen border-t-2">
            <th scope="row" className="text-espresso py-3 pr-3 pl-4 font-semibold">
              {itemLevel ? 'All orders' : 'Total'}
            </th>
            {COLUMNS.map((column) => (
              <td
                key={column.label}
                className="text-espresso px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums"
              >
                {column.value(report.totals)}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {itemLevel ? (
        <p className="text-walnut border-ledger border-t px-4 py-3 text-xs">
          Product and brand rows count item prices only. The total row is whole orders, with
          delivery charges and coupon discounts, so the rows don’t add up to it.
        </p>
      ) : null}
    </div>
  );
}
