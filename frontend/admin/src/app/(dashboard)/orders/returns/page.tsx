'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ChevronLeft, ChevronRight, PackageCheck, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OrderCardList } from '@/components/orders/order-card-list';
import { OrdersTable } from '@/components/orders/orders-table';
import { ReturnsSummaryCards } from '@/components/orders/returns-summary-cards';
import {
  adminOrderKeys,
  listAdminOrders,
  type AdminOrderListParams,
} from '@/lib/admin-orders-client';
import {
  getReturnsSummary,
  parseReturnsUrl,
  returnsHref,
  returnsSummaryKey,
  type ReturnsPageParams,
} from '@/lib/returns-summary';

const PAGE_SIZE = 20;

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function ReturnsPageContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKey = searchParams?.toString() ?? '';
  const params = React.useMemo(() => parseReturnsUrl(new URLSearchParams(urlKey)), [urlKey]);
  const range = { from: params.from, to: params.to };

  const navigate = (next: ReturnsPageParams): void =>
    router.replace(returnsHref(next), { scroll: false });
  const setRange = (key: 'from' | 'to', value: string): void =>
    navigate({ ...range, [key]: value || undefined });

  const summaryQuery = useQuery({
    queryKey: returnsSummaryKey(range),
    queryFn: () => getReturnsSummary(range),
    placeholderData: (previous) => previous,
  });

  const listParams: AdminOrderListParams = {
    ...range,
    status: ['cancelled', 'returned'],
    page: params.page,
    limit: PAGE_SIZE,
  };
  const ordersQuery = useQuery({
    queryKey: adminOrderKeys.list(listParams),
    queryFn: () => listAdminOrders(listParams),
    placeholderData: (previous) => previous,
  });

  const items = ordersQuery.data?.items ?? [];
  const meta = ordersQuery.data?.meta;
  const hasRange = Boolean(params.from || params.to);

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div>
        <h1 className="text-espresso text-2xl font-bold tracking-tight">
          Returns &amp; Cancellations
        </h1>
        <p className="text-walnut mt-1 text-sm">
          Orders placed in the period that were cancelled or returned, and why
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full space-y-1.5 sm:w-44">
          <Label htmlFor="returns-from">From</Label>
          <Input
            id="returns-from"
            type="date"
            value={params.from ?? ''}
            max={params.to}
            onChange={(e) => setRange('from', e.target.value)}
          />
        </div>
        <div className="w-full space-y-1.5 sm:w-44">
          <Label htmlFor="returns-to">To</Label>
          <Input
            id="returns-to"
            type="date"
            value={params.to ?? ''}
            min={params.from}
            onChange={(e) => setRange('to', e.target.value)}
          />
        </div>
        <Button variant="ghost" size="md" disabled={!hasRange} onClick={() => navigate({})}>
          All time
        </Button>
      </div>

      {summaryQuery.isError ? (
        <div className="border-strong bg-paper flex flex-wrap items-center gap-3 rounded-lg border p-4 text-sm">
          <AlertCircle className="text-status-danger-ink h-5 w-5" aria-hidden="true" />
          <span className="text-espresso">
            {errorMessage(summaryQuery.error, 'Couldn’t load the summary.')}
          </span>
          <Button variant="outline" size="sm" onClick={() => void summaryQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <ReturnsSummaryCards summary={summaryQuery.data} />
      )}

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {ordersQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading cancelled and returned orders"
          >
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : ordersQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load orders</p>
              <p className="text-walnut text-xs">
                {errorMessage(ordersQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void ordersQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <PackageCheck className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">
                No cancelled or returned orders
              </h2>
              <p className="text-walnut text-sm">
                {hasRange
                  ? 'None of the orders placed in this period were cancelled or returned.'
                  : 'Cancelled and returned orders will appear here.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="hidden min-[1360px]:block">
              <OrdersTable items={items} showReason />
            </div>
            <div className="min-[1360px]:hidden">
              <OrderCardList items={items} showReason />
            </div>
            {meta && meta.totalPages > 1 ? (
              <div className="border-ledger text-walnut flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
                <span className="tabular-nums">
                  {(meta.page - 1) * meta.limit + 1}–{Math.min(meta.page * meta.limit, meta.total)}{' '}
                  of {meta.total}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={meta.page <= 1 || ordersQuery.isFetching}
                    onClick={() => navigate({ ...range, page: meta.page - 1 })}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="tabular-nums">
                    Page {meta.page} of {meta.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={meta.page >= meta.totalPages || ordersQuery.isFetching}
                    onClick={() => navigate({ ...range, page: meta.page + 1 })}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default function ReturnsPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading returns…</div>}>
      <ReturnsPageContent />
    </React.Suspense>
  );
}
