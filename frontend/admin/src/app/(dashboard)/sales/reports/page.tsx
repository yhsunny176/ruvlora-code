'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, BarChart3, Download, RefreshCw } from 'lucide-react';
import { SalesReportGroupByEnum, type SalesReportGroupBy } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RevenueChart } from '@/components/reports/revenue-chart';
import { SalesReportKpis } from '@/components/reports/sales-report-kpis';
import { SalesReportTable } from '@/components/reports/sales-report-table';
import {
  GROUP_BY_LABELS,
  RANGE_PRESETS,
  downloadSalesReportCsv,
  getSalesReport,
  parseSalesReportUrl,
  salesRangePreset,
  salesReportHref,
  salesReportKeys,
  type SalesReportParams,
} from '@/lib/admin-reports-client';
import { cn } from '@/lib/utils';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function SalesReportContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKey = searchParams?.toString() ?? '';
  const params = React.useMemo(() => parseSalesReportUrl(new URLSearchParams(urlKey)), [urlKey]);

  const navigate = (next: SalesReportParams): void =>
    router.replace(salesReportHref(next), { scroll: false });
  const setDay = (key: 'from' | 'to', value: string): void => {
    if (value) navigate({ ...params, [key]: value });
  };

  // The chart and headline figures always need the day view; the table follows the grouping.
  const dayParams: SalesReportParams = { ...params, groupBy: 'day' };
  const dayQuery = useQuery({
    queryKey: salesReportKeys.report(dayParams),
    queryFn: () => getSalesReport(dayParams),
    placeholderData: (previous) => previous,
  });
  const groupQuery = useQuery({
    queryKey: salesReportKeys.report(params),
    queryFn: () => getSalesReport(params),
    placeholderData: (previous) => previous,
    enabled: params.groupBy !== 'day',
  });
  const tableQuery = params.groupBy === 'day' ? dayQuery : groupQuery;
  const tableReport = tableQuery.data?.groupBy === params.groupBy ? tableQuery.data : undefined;

  const activePreset = RANGE_PRESETS.find((preset) => {
    const range = salesRangePreset(preset.days);
    return range.from === params.from && range.to === params.to;
  });

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Sales Report</h1>
          <p className="text-walnut mt-1 text-sm">Sales / Sales Report</p>
        </div>
        <Button
          variant="outline"
          size="lg"
          className="h-11"
          disabled={!tableReport}
          onClick={() => tableReport && downloadSalesReportCsv(tableReport)}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          CSV
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full min-w-0 space-y-1.5 min-[360px]:w-[calc(50%-0.375rem)] sm:w-44">
          <Label htmlFor="report-from">From</Label>
          <Input
            id="report-from"
            type="date"
            className="min-w-0 px-2 sm:px-3"
            value={params.from}
            max={params.to}
            onChange={(e) => setDay('from', e.target.value)}
          />
        </div>
        <div className="w-full min-w-0 space-y-1.5 min-[360px]:w-[calc(50%-0.375rem)] sm:w-44">
          <Label htmlFor="report-to">To</Label>
          <Input
            id="report-to"
            type="date"
            className="min-w-0 px-2 sm:px-3"
            value={params.to}
            min={params.from}
            onChange={(e) => setDay('to', e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {RANGE_PRESETS.map((preset) => (
            <Button
              key={preset.days}
              variant={activePreset === preset ? 'secondary' : 'ghost'}
              size="md"
              aria-pressed={activePreset === preset}
              onClick={() => navigate({ ...params, ...salesRangePreset(preset.days) })}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>

      {dayQuery.isError ? (
        <div className="border-strong bg-paper flex flex-col items-center justify-center gap-3 rounded-lg border p-10 text-center">
          <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-espresso text-sm font-semibold">Couldn’t load the sales report</p>
            <p className="text-walnut text-xs">
              {errorMessage(dayQuery.error, 'Check the API connection and retry.')}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void dayQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <>
          <SalesReportKpis totals={dayQuery.data?.totals} />
          {dayQuery.data ? (
            <RevenueChart rows={dayQuery.data.rows} />
          ) : (
            <div
              className="bg-paper border-strong h-80 animate-pulse rounded-lg border"
              role="status"
              aria-label="Loading chart"
            />
          )}
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-espresso text-base font-semibold">Breakdown</h2>
        <div
          role="tablist"
          aria-label="Group sales by"
          className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
        >
          {SalesReportGroupByEnum.options.map((groupBy: SalesReportGroupBy) => (
            <button
              key={groupBy}
              type="button"
              role="tab"
              aria-selected={params.groupBy === groupBy}
              onClick={() => navigate({ ...params, groupBy })}
              className={cn(
                'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                params.groupBy === groupBy
                  ? 'bg-paper text-espresso font-medium shadow-sm'
                  : 'text-walnut hover:text-espresso',
              )}
            >
              {GROUP_BY_LABELS[groupBy]}
            </button>
          ))}
        </div>
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {tableQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <p className="text-espresso text-sm font-semibold">
              {errorMessage(tableQuery.error, 'Couldn’t load the breakdown.')}
            </p>
            <Button variant="outline" size="sm" onClick={() => void tableQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : !tableReport ? (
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
        ) : tableReport.rows.length === 0 ? (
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
          <SalesReportTable report={tableReport} />
        )}
      </div>
    </div>
  );
}

export default function SalesReportPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading sales report…</div>}>
      <SalesReportContent />
    </React.Suspense>
  );
}
