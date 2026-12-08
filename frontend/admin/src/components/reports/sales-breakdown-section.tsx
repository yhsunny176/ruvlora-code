'use client';

import * as React from 'react';
import { AlertCircle, BarChart3, Download, RefreshCw } from 'lucide-react';
import type { SalesReport, SalesReportGroupBy } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { SalesReportTable } from '@/components/reports/sales-report-table';
import { GROUP_BY_LABELS, downloadSalesReportCsv } from '@/lib/admin-reports-client';
import { cn } from '@/lib/utils';

interface SalesBreakdownSectionProps {
  /** Tabs to offer; leave out "day" on a single-day period. */
  groups: readonly SalesReportGroupBy[];
  groupBy: SalesReportGroupBy;
  onGroupByChange: (groupBy: SalesReportGroupBy) => void;
  /** The grouped report for `groupBy`; undefined while loading. */
  report: SalesReport | undefined;
  error?: unknown;
  onRetry: () => void;
}

const errorText = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Couldn’t load the breakdown.';

/** Grouped totals (by day / product / brand / zone) with their CSV download. */
export function SalesBreakdownSection({
  groups,
  groupBy,
  onGroupByChange,
  report,
  error,
  onRetry,
}: SalesBreakdownSectionProps): React.JSX.Element {
  return (
    <section aria-labelledby="sales-breakdown-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sales-breakdown-heading" className="text-espresso text-base font-semibold">
          Breakdown
        </h2>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Group sales by"
            className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
          >
            {groups.map((group) => (
              <button
                key={group}
                type="button"
                role="tab"
                aria-selected={groupBy === group}
                onClick={() => onGroupByChange(group)}
                className={cn(
                  'focus-visible:ring-focus-ring h-9 shrink-0 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                  groupBy === group
                    ? 'bg-paper text-espresso font-medium shadow-sm'
                    : 'text-walnut hover:text-espresso',
                )}
              >
                {GROUP_BY_LABELS[group]}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="lg"
            className="h-11"
            disabled={!report}
            onClick={() => report && downloadSalesReportCsv(report)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Breakdown CSV
          </Button>
        </div>
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {error ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <p className="text-espresso text-sm font-semibold">{errorText(error)}</p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : !report ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading breakdown"
          >
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : report.rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <BarChart3 className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="text-espresso text-base font-semibold">No sales in this range</h3>
              <p className="text-walnut text-sm">
                Orders placed between these dates will show here once they are confirmed.
              </p>
            </div>
          </div>
        ) : (
          <SalesReportTable report={report} />
        )}
      </div>
    </section>
  );
}
