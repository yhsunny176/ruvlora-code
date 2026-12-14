'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  History,
  PackageCheck,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  InventoryStockFilterEnum,
  type AdminInventoryItem,
  type InventoryStockFilter,
} from '@ruvlora/shared';
import { AdjustDialog } from '@/components/inventory/adjust-dialog';
import {
  InventoryCardList,
  InventoryStatsCards,
  InventoryTable,
  type InventoryCardKey,
} from '@/components/inventory/inventory-table';
import { Button } from '@/components/ui/button';
import { listInventory, type InventoryListParams } from '@/lib/admin-inventory-client';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

const TABS: ReadonlyArray<{ id: InventoryStockFilter; label: string }> = [
  { id: 'attention', label: 'Needs restock' },
  { id: 'all', label: 'All variants' },
];

const SUBTITLES: Record<InventoryStockFilter, string> = {
  attention: 'Low and out of stock variants, lowest first',
  low: 'Low stock variants',
  out: 'Out of stock variants',
  in: 'Variants in stock',
  all: 'All variants',
};

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function InventoryPageContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isReadOnly = !useCan('inventory.adjust');

  const parsedStock = InventoryStockFilterEnum.safeParse(searchParams?.get('stock'));
  const stock: InventoryStockFilter = parsedStock.success ? parsedStock.data : 'attention';
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [adjusting, setAdjusting] = React.useState<AdminInventoryItem | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => setPage(1), [stock, debouncedSearch]);

  const params: InventoryListParams = { stock, search: debouncedSearch, page, limit: PAGE_SIZE };
  const listQuery = useQuery({
    queryKey: ['admin', 'inventory', 'list', params],
    queryFn: () => listInventory(params),
    placeholderData: (previous) => previous,
  });

  const setStock = (next: InventoryStockFilter): void => {
    router.replace(next === 'attention' ? '/inventory' : `/inventory?stock=${next}`);
  };

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const activeCard: InventoryCardKey | null =
    stock === 'all' || stock === 'in' || stock === 'low' || stock === 'out' ? stock : null;

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Inventory</h1>
          <p className="text-walnut mt-1 text-sm">{SUBTITLES[stock]}</p>
        </div>
        <Link
          href="/inventory/logs"
          className="bg-btn-purple hover:bg-btn-purple-hover focus-visible:ring-focus-ring inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium text-white transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <History className="h-4 w-4" aria-hidden="true" />
          Stock History
        </Link>
      </div>

      <InventoryStatsCards
        counts={listQuery.data?.counts}
        isLoading={listQuery.isLoading}
        active={activeCard}
        onSelect={setStock}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search by product, brand or SKU"
            placeholder="Search product, brand or SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-10 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>

        <div role="tablist" aria-label="Stock view" className="bg-linen inline-flex rounded-md p-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={stock === tab.id}
              onClick={() => setStock(tab.id)}
              className={cn(
                'focus-visible:ring-focus-ring h-8 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                stock === tab.id
                  ? 'bg-paper text-espresso font-medium shadow-sm'
                  : 'text-walnut hover:text-espresso',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isReadOnly ? (
          <p className="text-muted text-xs xl:ml-auto">
            View only. Ask the owner for access to adjust stock.
          </p>
        ) : null}
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {listQuery.isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-busy="true" aria-label="Loading stock">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load stock</p>
              <p className="text-walnut text-xs">
                {errorMessage(listQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <PackageCheck className="text-status-success-ink h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">
                {debouncedSearch
                  ? 'No variants match this search'
                  : stock === 'attention'
                    ? 'Nothing needs restocking'
                    : 'No variants here'}
              </h2>
              <p className="text-walnut text-sm">
                {stock === 'attention' && !debouncedSearch
                  ? 'Every active size is above its low-stock level.'
                  : 'Try a different search or view.'}
              </p>
            </div>
            {stock !== 'all' ? (
              <Button variant="outline" size="sm" onClick={() => setStock('all')}>
                Show all variants
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <InventoryTable items={items} canAdjust={!isReadOnly} onAdjust={setAdjusting} />
            </div>
            <div className="md:hidden">
              <InventoryCardList items={items} canAdjust={!isReadOnly} onAdjust={setAdjusting} />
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
                    disabled={page <= 1 || listQuery.isFetching}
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
                    disabled={page >= meta.totalPages || listQuery.isFetching}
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

      {adjusting ? <AdjustDialog item={adjusting} onClose={() => setAdjusting(null)} /> : null}
    </div>
  );
}

export default function InventoryPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading stock…</div>}>
      <InventoryPageContent />
    </React.Suspense>
  );
}
