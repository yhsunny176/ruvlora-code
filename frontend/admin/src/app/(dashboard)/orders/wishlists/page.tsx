'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ChevronLeft, ChevronRight, Heart, RefreshCw, Search } from 'lucide-react';
import {
  WishlistStockFilterEnum,
  type AdminWishlistItem,
  type WishlistStockFilter,
} from '@ruvlora/shared';
import { InventoryStatsCards } from '@/components/inventory/inventory-table';
import {
  WishlistCustomersDialog,
  WishlistReportCardList,
  WishlistReportTable,
} from '@/components/wishlists/wishlist-report-table';
import { Button } from '@/components/ui/button';
import { listWishlistReport, type WishlistReportParams } from '@/lib/admin-wishlist-client';

const PAGE_SIZE = 20;

const CARD_LABELS = {
  all: 'Wishlisted Products',
  in: 'In Stock',
  low: 'Low Stock',
  out: 'Out Of Stock',
} as const;

const EMPTY_TITLES: Record<WishlistStockFilter, string> = {
  all: 'No saved products yet',
  in: 'No wishlisted products in stock',
  low: 'No wishlisted products running low',
  out: 'No wishlisted products out of stock',
};

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function WishlistsPageContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const parsedStock = WishlistStockFilterEnum.safeParse(searchParams?.get('stock'));
  const stock: WishlistStockFilter = parsedStock.success ? parsedStock.data : 'all';
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [drillDown, setDrillDown] = React.useState<AdminWishlistItem | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => setPage(1), [stock, debouncedSearch]);

  const params: WishlistReportParams = { stock, search: debouncedSearch, page, limit: PAGE_SIZE };
  const listQuery = useQuery({
    queryKey: ['admin', 'wishlists', 'list', params],
    queryFn: () => listWishlistReport(params),
    placeholderData: (previous) => previous,
  });

  const setStock = (next: WishlistStockFilter): void => {
    router.replace(next === 'all' ? '/orders/wishlists' : `/orders/wishlists?stock=${next}`);
  };

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const totals = listQuery.data?.totals;

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div>
        <h1 className="text-espresso text-2xl font-bold tracking-tight">Wishlists</h1>
        <p className="text-walnut mt-1 text-sm">
          {totals
            ? `Most saved first · ${totals.saves} ${totals.saves === 1 ? 'save' : 'saves'} by ${totals.customers} ${totals.customers === 1 ? 'shopper' : 'shoppers'}`
            : 'Most saved first'}
        </p>
      </div>

      <InventoryStatsCards
        counts={listQuery.data?.counts}
        isLoading={listQuery.isLoading}
        active={stock}
        onSelect={setStock}
        labels={CARD_LABELS}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search by product or brand"
            placeholder="Search product or brand"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-10 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>
        <p className="text-muted text-xs">
          Open Out Of Stock to see what shoppers want but cannot buy yet.
        </p>
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {listQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading wishlists"
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load wishlists</p>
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
            <Heart className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">
                {debouncedSearch ? 'No products match this search' : EMPTY_TITLES[stock]}
              </h2>
              <p className="text-walnut text-sm">
                {stock === 'all' && !debouncedSearch
                  ? 'Products appear here when signed-in shoppers tap the heart.'
                  : 'Try a different search or view.'}
              </p>
            </div>
            {stock !== 'all' ? (
              <Button variant="outline" size="sm" onClick={() => setStock('all')}>
                Show all wishlisted products
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <WishlistReportTable items={items} onShowCustomers={setDrillDown} />
            </div>
            <div className="md:hidden">
              <WishlistReportCardList items={items} onShowCustomers={setDrillDown} />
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

      {drillDown ? (
        <WishlistCustomersDialog item={drillDown} onClose={() => setDrillDown(null)} />
      ) : null}
    </div>
  );
}

export default function WishlistsPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading wishlists…</div>}>
      <WishlistsPageContent />
    </React.Suspense>
  );
}
