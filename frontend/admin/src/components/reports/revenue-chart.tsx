'use client';

import * as React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { SalesReportRow } from '@ruvlora/shared';
import { formatShortDay } from '@/lib/admin-reports-client';
import { formatBdt } from '@/lib/utils';

// SVG attributes can't read Tailwind utilities; these mirror globals.css tokens
// (accent-amber, ink-walnut, border-ledger). Bar colour passes the dataviz validator on white.
const BAR = '#1677ff';
const AXIS_INK = '#4b5563';
const GRID = '#e5e7eb';

const compactBdt = (value: number) =>
  `৳${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)}`;

interface TooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: SalesReportRow }>;
}

function RevenueTooltip({ active, payload }: TooltipProps): React.JSX.Element | null {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="bg-paper border-strong rounded-md border px-3 py-2 text-xs shadow-sm">
      <p className="text-espresso font-semibold">{formatShortDay(row.key)}</p>
      <p className="text-espresso mt-1 tabular-nums">
        Revenue {formatBdt(row.revenue)}
        <span className="text-walnut"> · {row.deliveredOrders} delivered</span>
      </p>
      <p className="text-walnut tabular-nums">
        Booked {formatBdt(row.bookedRevenue)} · {row.bookedOrders}{' '}
        {row.bookedOrders === 1 ? 'order' : 'orders'}
      </p>
    </div>
  );
}

/** Delivered revenue per Dhaka day; one series, so the title names it (no legend). */
export function RevenueChart({ rows }: { rows: readonly SalesReportRow[] }): React.JSX.Element {
  const total = rows.reduce((sum, row) => sum + row.revenue, 0);
  const best = rows.reduce<SalesReportRow | null>(
    (top, row) => (row.revenue > (top?.revenue ?? 0) ? row : top),
    null,
  );
  const summary = best
    ? `Delivered revenue per day, ${formatBdt(total)} in total; highest on ${formatShortDay(best.key)} at ${formatBdt(best.revenue)}.`
    : 'No delivered revenue in this range.';

  return (
    <figure className="bg-paper border-strong rounded-lg border p-4 sm:p-5">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-espresso text-base font-semibold">Revenue by day</span>
        <span className="text-walnut text-xs">Delivered orders, by the day they were placed</span>
      </figcaption>
      <div className="h-64 sm:h-72" role="img" aria-label={summary}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows as SalesReportRow[]}
            margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
            barCategoryGap={rows.length > 60 ? 1 : 2}
          >
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="key"
              tickFormatter={formatShortDay}
              tick={{ fill: AXIS_INK, fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              minTickGap={24}
            />
            <YAxis
              tickFormatter={compactBdt}
              tick={{ fill: AXIS_INK, fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={56}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ fill: GRID, opacity: 0.6 }}
              content={<RevenueTooltip />}
              isAnimationActive={false}
            />
            <Bar
              dataKey="revenue"
              fill={BAR}
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
