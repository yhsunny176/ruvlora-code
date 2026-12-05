'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  INVENTORY_CHANGE_LABELS,
  InventoryChangeTypeEnum,
  type InventoryChangeType,
} from '@ruvlora/shared';
import {
  InventoryLogCards,
  InventoryLogTable,
  InventoryLogTotals,
} from '@/components/inventory/inventory-log-table';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import {
  inventoryLogHref,
  listInventoryLogs,
  parseInventoryLogUrl,
  type InventoryLogFilters,
} from '@/lib/admin-inventory-client';

const PAGE_SIZE = 30;

const fieldClass =
  'border-strong bg-paper text-espresso focus-visible:ring-focus-ring h-10 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function InventoryLogsContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = React.useMemo(
    () => parseInventoryLogUrl(new URLSearchParams(searchParams?.toString() ?? '')),
    [searchParams],
  );
  const [search, setSearch] = React.useState(filters.search ?? '');
  const [page, setPage] = React.useState(1);

  const update = React.useCallback(
    (patch: Partial<InventoryLogFilters>) => {
      router.replace(inventoryLogHref({ ...filters, ...patch }));
    },
    [filters, router],
  );

  // Search box -> URL, debounced.
  React.useEffect(() => {
    const next = search.trim() || undefined;
    if (next === filters.search) return;
    const timer = setTimeout(() => update({ search: next }), 300);
    return () => clearTimeout(timer);
  }, [search, filters.search, update]);

  const filterKey = JSON.stringify(filters);
  React.useEffect(() => setPage(1), [filterKey]);

  const logsQuery = useQuery({
    queryKey: ['admin', 'inventory', 'logs', filters, page],
    queryFn: () => listInventoryLogs({ ...filters, page, limit: PAGE_SIZE }),
    placeholderData: (previous) => previous,
  });

  const items = logsQuery.data?.items ?? [];
  const meta = logsQuery.data?.meta;
  const hasFilters = Boolean(
    filters.variantId || filters.changeType || filters.search || filters.from || filters.to,
  );
  const variantName = filters.variantId
    ? items[0]
      ? `${items[0].productName ?? 'Product'} · ${items[0].volumeMl ?? '?'} ml (${items[0].sku ?? ''})`
      : 'one size'
    : null;

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Stock History</h1>
          <p className="text-walnut mt-1 text-sm">Inventory › every stock change, newest first</p>
        </div>
        <Link
          href="/inventory"
          className="border-strong bg-paper text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-11 items-center gap-2 rounded-md border px-5 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Inventory
        </Link>
      </div>

      <InventoryLogTotals totals={logsQuery.data?.totals} isLoading={logsQuery.isLoading} />

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative w-full sm:w-72">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search by product, SKU or order number"
            placeholder="Product, SKU or order number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${fieldClass} w-full pl-9`}
          />
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium">
          <span className="text-walnut">Change type</span>
          <Select
            value={filters.changeType ?? ''}
            onChange={(e) => {
              const parsed = InventoryChangeTypeEnum.safeParse(e.target.value);
              update({ changeType: parsed.success ? parsed.data : undefined });
            }}
            className="w-48"
          >
            <option value="">All types</option>
            {(Object.keys(INVENTORY_CHANGE_LABELS) as InventoryChangeType[]).map((type) => (
              <option key={type} value={type}>
                {INVENTORY_CHANGE_LABELS[type]}
              </option>
            ))}
          </Select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium">
          <span className="text-walnut">From</span>
          <input
            type="date"
            value={filters.from ?? ''}
            max={filters.to}
            onChange={(e) => update({ from: e.target.value || undefined })}
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          <span className="text-walnut">To</span>
          <input
            type="date"
            value={filters.to ?? ''}
            min={filters.from}
            onChange={(e) => update({ to: e.target.value || undefined })}
            className={fieldClass}
          />
        </label>

        {hasFilters ? (
          <Button
            variant="ghost"
            size="lg"
            onClick={() => {
              setSearch('');
              router.replace('/inventory/logs');
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Clear filters
          </Button>
        ) : null}
      </div>

      {variantName ? (
        <p className="bg-linen text-espresso inline-flex flex-wrap items-center gap-2 rounded-md px-3 py-1.5 text-sm">
          Showing {variantName}
          <button
            type="button"
            onClick={() => update({ variantId: undefined })}
            className="text-walnut hover:text-espresso focus-visible:ring-focus-ring inline-flex cursor-pointer items-center rounded-sm focus-visible:ring-2 focus-visible:outline-none"
            aria-label="Show every size"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </p>
      ) : null}

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {logsQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading stock history"
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : logsQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load the stock history</p>
              <p className="text-walnut text-xs">
                {errorMessage(logsQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void logsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <ClipboardList className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">No stock changes found</h2>
              <p className="text-walnut text-sm">
                {hasFilters
                  ? 'Nothing matches these filters.'
                  : 'Orders, cancellations and manual adjustments will appear here.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <InventoryLogTable items={items} />
            </div>
            <div className="md:hidden">
              <InventoryLogCards items={items} />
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
                    disabled={page <= 1 || logsQuery.isFetching}
                    onClick={() => setPage((p) => p - 1)}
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
                    disabled={page >= meta.totalPages || logsQuery.isFetching}
                    onClick={() => setPage((p) => p + 1)}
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

export default function InventoryLogsPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading stock history…</div>}>
      <InventoryLogsContent />
    </React.Suspense>
  );
}
