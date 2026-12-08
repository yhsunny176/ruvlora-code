'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Download, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { previousSalesPeriod, type SalesPeriod } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { RevenueChart } from '@/components/reports/revenue-chart';
import { SalesBreakdownSection } from '@/components/reports/sales-breakdown-section';
import { SalesOrdersSection } from '@/components/reports/sales-orders-section';
import { SalesPeriodBar } from '@/components/reports/sales-period-bar';
import { SalesReportKpis } from '@/components/reports/sales-report-kpis';
import {
  breakdownGroupBy,
  breakdownGroups,
  getSalesOrders,
  getSalesReport,
  parseSalesPeriodUrl,
  parseSalesTableUrl,
  salesOrdersKeys,
  salesPeriodHref,
  salesReportKeys,
  showsDailyTrend,
  type SalesOrdersParams,
  type SalesPeriodState,
  type SalesReportParams,
  type SalesTableState,
} from '@/lib/admin-reports-client';
import { EXPORT_FORMAT_LABELS, type ProductExportFormat } from '@/lib/product-export';
import { SALES_EXPORT_MAX_ROWS, exportSalesOrders } from '@/lib/sales-report-export';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function SalesReportContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKey = searchParams?.toString() ?? '';
  const state = React.useMemo((): SalesPeriodState => {
    const search = new URLSearchParams(urlKey);
    return { ...parseSalesPeriodUrl(search), table: parseSalesTableUrl(search) };
  }, [urlKey]);
  const { period } = state;
  const table = state.table!;
  // A single day has no "By day" tab or chart; its breakdown falls back to products.
  const dailyTrend = showsDailyTrend(period);
  const params: SalesReportParams = {
    from: period.from,
    to: period.to,
    groupBy: breakdownGroupBy(period, state.groupBy),
  };

  const navigate = React.useCallback(
    (next: SalesPeriodState): void => router.replace(salesPeriodHref(next), { scroll: false }),
    [router],
  );
  // A new period starts the table on page 1 but keeps its tab, search and filters.
  const setPeriod = (next: SalesPeriod): void =>
    navigate({ ...state, period: next, table: { ...table, page: 1 } });
  const setTable = React.useCallback(
    (next: SalesTableState): void => navigate({ ...state, table: next }),
    [navigate, state],
  );

  // Headline cards: whole period (no table filters), and the previous period for comparison.
  const previous = previousSalesPeriod(period);
  const summaryParams: SalesOrdersParams = { from: period.from, to: period.to, page: 1, limit: 1 };
  const previousParams: SalesOrdersParams = {
    from: previous.from,
    to: previous.to,
    page: 1,
    limit: 1,
  };
  const summaryQuery = useQuery({
    queryKey: salesOrdersKeys.list(summaryParams),
    queryFn: () => getSalesOrders(summaryParams),
    placeholderData: (prev) => prev,
  });
  const previousQuery = useQuery({
    queryKey: salesOrdersKeys.list(previousParams),
    queryFn: () => getSalesOrders(previousParams),
  });

  // The chart needs the day view (2+ day periods only); the breakdown follows the grouping.
  const dayParams: SalesReportParams = { ...params, groupBy: 'day' };
  const dayQuery = useQuery({
    queryKey: salesReportKeys.report(dayParams),
    queryFn: () => getSalesReport(dayParams),
    placeholderData: (previous) => previous,
    enabled: dailyTrend,
  });
  const groupQuery = useQuery({
    queryKey: salesReportKeys.report(params),
    queryFn: () => getSalesReport(params),
    placeholderData: (previous) => previous,
    enabled: params.groupBy !== 'day',
  });
  const [exporting, setExporting] = React.useState<ProductExportFormat | null>(null);
  const runExport = async (format: ProductExportFormat): Promise<void> => {
    setExporting(format);
    try {
      const result = await exportSalesOrders(period, table, format);
      const label = EXPORT_FORMAT_LABELS[format];
      if (result.exported === 0) toast.info('No orders to export for the current filters.');
      else if (result.truncated)
        toast.warning(
          `Exported the first ${SALES_EXPORT_MAX_ROWS.toLocaleString('en-US')} of ${result.total.toLocaleString('en-US')} orders as ${label}. Narrow the period for the rest.`,
        );
      else
        toast.success(
          `Exported ${result.exported} ${result.exported === 1 ? 'order' : 'orders'} as ${label}.`,
        );
    } catch (error) {
      toast.error(errorMessage(error, 'Export failed. Please try again.'));
    } finally {
      setExporting(null);
    }
  };

  const tableQuery = params.groupBy === 'day' ? dayQuery : groupQuery;
  const tableReport = tableQuery.data?.groupBy === params.groupBy ? tableQuery.data : undefined;

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Sales Report</h1>
          <p className="text-walnut mt-1 text-sm">Sales / Sales Report</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['csv', 'pdf', 'xlsx'] as const).map((format) => (
            <Button
              key={format}
              variant="outline"
              size="lg"
              className="h-11"
              disabled={exporting !== null}
              onClick={() => void runExport(format)}
              aria-label={`Export orders as ${EXPORT_FORMAT_LABELS[format]}`}
            >
              {exporting === format ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {EXPORT_FORMAT_LABELS[format]}
            </Button>
          ))}
        </div>
      </div>

      <SalesPeriodBar period={period} onChange={setPeriod} />

      {summaryQuery.isError ? (
        <div className="border-strong bg-paper flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-sm">
          <span className="text-espresso">
            {errorMessage(summaryQuery.error, 'Couldn’t load the summary.')}
          </span>
          <Button variant="outline" size="sm" onClick={() => void summaryQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <SalesReportKpis
          current={summaryQuery.data}
          previous={previousQuery.data}
          periodKind={period.kind}
        />
      )}

      <SalesOrdersSection period={period} table={table} onTableChange={setTable} />

      <SalesBreakdownSection
        groups={breakdownGroups(period)}
        groupBy={params.groupBy}
        onGroupByChange={(groupBy) => navigate({ ...state, groupBy })}
        report={tableReport}
        error={tableQuery.isError ? tableQuery.error : undefined}
        onRetry={() => void tableQuery.refetch()}
      />

      {dailyTrend &&
        (dayQuery.isError ? (
          <div className="border-strong bg-paper flex flex-col items-center justify-center gap-3 rounded-lg border p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load the chart</p>
              <p className="text-walnut text-xs">
                {errorMessage(dayQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void dayQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : dayQuery.data ? (
          <RevenueChart rows={dayQuery.data.rows} />
        ) : (
          <div
            className="bg-paper border-strong h-80 animate-pulse rounded-lg border"
            role="status"
            aria-label="Loading chart"
          />
        ))}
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
