'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ListFilter,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { AdminStockState } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { BulkActionBar } from '@/components/products/list/bulk-action-bar';
import {
  countActiveFilters,
  ProductFilterPanel,
  type ProductListFilters,
} from '@/components/products/list/product-filter-panel';
import { ProductStatsCards } from '@/components/products/list/product-stats-cards';
import { ProductSummaryDialog } from '@/components/products/list/product-summary-dialog';
import { ProductsTable } from '@/components/products/list/products-table';
import {
  bulkSetAdminProductStatus,
  deleteAdminProduct,
  getAdminProductStats,
  listAdminProducts,
  type AdminProductListItem,
  type AdminProductListParams,
} from '@/lib/admin-products-client';
import {
  EXPORT_FORMAT_LABELS,
  exportProducts,
  type ProductExportFormat,
} from '@/lib/product-export';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

type StatusTab = 'all' | 'draft' | 'active';

const STATUS_TABS: ReadonlyArray<{ id: StatusTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Drafts' },
  { id: 'active', label: 'Published' },
];

const PAGE_SIZE = 20;
const FILTER_PANEL_ID = 'product-filters';

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

/** Loads every product matching the current filters (100 per request) for export. */
async function fetchAllMatching(params: AdminProductListParams): Promise<AdminProductListItem[]> {
  const all: AdminProductListItem[] = [];
  for (let page = 1; ; page += 1) {
    const res = await listAdminProducts({ ...params, page, limit: 100 });
    all.push(...res.data);
    if (page >= res.meta.totalPages) return all;
  }
}

function ProductsPageContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const isReadOnly = !useCan('products.edit');
  const canPublish = useCan('products.publish');

  const urlStatus = searchParams?.get('status');
  const statusFilter: StatusTab =
    urlStatus === 'active' || urlStatus === 'draft' ? urlStatus : 'all';
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [stockState, setStockState] = React.useState<AdminStockState | undefined>();
  const [filters, setFilters] = React.useState<ProductListFilters>({});
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<Map<string, AdminProductListItem>>(new Map());
  const [busy, setBusy] = React.useState(false);
  const [exporting, setExporting] = React.useState<ProductExportFormat | null>(null);
  const [viewing, setViewing] = React.useState<AdminProductListItem | null>(null);
  const [pendingIds, setPendingIds] = React.useState<ReadonlySet<string>>(new Set());

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const listParams: AdminProductListParams = {
    status: statusFilter,
    search: debouncedSearch,
    stockState,
    ...filters,
  };
  const filterKey = JSON.stringify(listParams);

  // Any change to what is listed starts from page 1 with nothing selected.
  React.useEffect(() => {
    setPage(1);
    setSelected(new Map());
  }, [filterKey]);

  const productsQuery = useQuery({
    queryKey: ['admin', 'products', 'list', listParams, page],
    queryFn: () => listAdminProducts({ ...listParams, page, limit: PAGE_SIZE }),
    placeholderData: (previous) => previous,
  });
  const statsQuery = useQuery({
    queryKey: ['admin', 'products', 'stats'],
    queryFn: getAdminProductStats,
  });

  const items = productsQuery.data?.data ?? [];
  const meta = productsQuery.data?.meta;
  const activeFilterCount = countActiveFilters(filters);
  const hasNarrowing = Boolean(debouncedSearch || stockState || activeFilterCount);

  const handleStatusTab = (next: StatusTab): void => {
    router.replace(next === 'all' ? '/products' : `/products?status=${next}`);
  };

  const toggleOne = (id: string): void => {
    setSelected((prev) => {
      const next = new Map(prev);
      const item = items.find((i) => i.id === id);
      if (next.has(id)) next.delete(id);
      else if (item) next.set(id, item);
      return next;
    });
  };

  const togglePage = (selectAll: boolean): void => {
    setSelected((prev) => {
      const next = new Map(prev);
      for (const item of items) {
        if (selectAll) next.set(item.id, item);
        else next.delete(item.id);
      }
      return next;
    });
  };

  const refreshCatalog = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
  };

  const runExport = async (
    format: ProductExportFormat,
    load: () => Promise<AdminProductListItem[]>,
  ): Promise<void> => {
    setExporting(format);
    try {
      const rows = await load();
      if (rows.length === 0) {
        toast.info('Nothing to export for the current filters.');
        return;
      }
      await exportProducts(rows, format);
      toast.success(
        `Exported ${rows.length} ${rows.length === 1 ? 'product' : 'products'} as ${EXPORT_FORMAT_LABELS[format]}.`,
      );
    } catch (error) {
      toast.error(errorMessage(error, 'Export failed. Please try again.'));
    } finally {
      setExporting(null);
    }
  };

  const handleBulkStatus = async (isActive: boolean): Promise<void> => {
    setBusy(true);
    try {
      const result = await bulkSetAdminProductStatus([...selected.keys()], isActive);
      const verb = isActive ? 'Published' : 'Unpublished';
      if (result.updated.length > 0) {
        toast.success(
          `${verb} ${result.updated.length} ${result.updated.length === 1 ? 'product' : 'products'}.`,
        );
      }
      if (result.skipped.length > 0) {
        toast.warning(`${result.skipped.length} not published: they're missing required details.`, {
          description: result.skipped
            .slice(0, 3)
            .map((s) => `${s.name ?? 'Unknown product'}: ${s.reasons[0] ?? 'incomplete'}`)
            .join(' · '),
          duration: 10_000,
        });
      }
      setSelected(new Map([...selected].filter(([id]) => !result.updated.includes(id))));
      await refreshCatalog();
    } catch (error) {
      toast.error(errorMessage(error, 'Could not update the selected products.'));
    } finally {
      setBusy(false);
    }
  };

  /** Row switch: same server checks as bulk publish, so incomplete products are refused. */
  const handleTogglePublish = async (item: AdminProductListItem): Promise<void> => {
    const next = !item.isActive;
    setPendingIds((prev) => new Set(prev).add(item.id));
    try {
      const result = await bulkSetAdminProductStatus([item.id], next);
      const blocked = result.skipped[0];
      if (blocked) {
        toast.warning(`“${item.name}” can't be published yet.`, {
          description: blocked.reasons.slice(0, 3).join(' · ') || 'Some details are missing.',
          duration: 10_000,
        });
      } else {
        toast.success(`${next ? 'Published' : 'Unpublished'} “${item.name}”.`);
      }
      await refreshCatalog();
    } catch (error) {
      toast.error(errorMessage(error, `Could not update “${item.name}”.`));
    } finally {
      setPendingIds((prev) => {
        const rest = new Set(prev);
        rest.delete(item.id);
        return rest;
      });
    }
  };

  const handleBulkDelete = async (): Promise<void> => {
    const count = selected.size;
    const confirmed = window.confirm(
      `Delete ${count} ${count === 1 ? 'product' : 'products'}? This cannot be undone. Products that appear in orders can't be deleted; unpublish them instead.`,
    );
    if (!confirmed) return;

    setBusy(true);
    const ids = [...selected.keys()];
    const results = await Promise.allSettled(ids.map((id) => deleteAdminProduct(id)));
    const failed = ids.filter((_, i) => results[i]?.status === 'rejected');
    const deleted = ids.length - failed.length;

    if (deleted > 0) {
      toast.success(`Deleted ${deleted} ${deleted === 1 ? 'product' : 'products'}.`);
    }
    if (failed.length > 0) {
      const firstError = results.find((r) => r.status === 'rejected');
      toast.error(`${failed.length} could not be deleted.`, {
        description:
          firstError?.status === 'rejected' ? errorMessage(firstError.reason, '') : undefined,
        duration: 10_000,
      });
    }
    setSelected(new Map([...selected].filter(([id]) => failed.includes(id))));
    await refreshCatalog();
    setBusy(false);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Products</h1>
          <p className="text-walnut mt-1 text-sm">
            {statusFilter === 'draft'
              ? 'Drafts'
              : statusFilter === 'active'
                ? 'Published'
                : 'All products'}
          </p>
        </div>

        {!isReadOnly ? (
          <Link
            href="/products/new"
            className="bg-btn-purple hover:bg-btn-purple-hover focus-visible:ring-focus-ring inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium text-white transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Product
          </Link>
        ) : null}
      </div>

      <ProductStatsCards
        stats={statsQuery.data}
        isLoading={statsQuery.isLoading}
        activeStockState={stockState}
        onSelectStockState={setStockState}
      />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72 lg:w-80">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search products by name, brand, slug or SKU prefix"
            placeholder="Search product, e.g. “Oud Royale”"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-10 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
        </div>

        <Button
          variant="outline"
          size="lg"
          aria-expanded={filtersOpen}
          aria-controls={FILTER_PANEL_ID}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <ListFilter className="h-4 w-4" aria-hidden="true" />
          Filter
          {activeFilterCount > 0 ? (
            <span className="bg-espresso rounded-sm px-1.5 text-xs text-white tabular-nums">
              {activeFilterCount}
            </span>
          ) : null}
        </Button>

        <div
          role="tablist"
          aria-label="Publication status"
          className="bg-linen inline-flex rounded-md p-1"
        >
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              onClick={() => handleStatusTab(tab.id)}
              className={cn(
                'focus-visible:ring-focus-ring h-8 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                statusFilter === tab.id
                  ? 'bg-paper text-espresso font-medium shadow-sm'
                  : 'text-walnut hover:text-espresso',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 xl:ml-auto">
          {(['csv', 'pdf', 'xlsx'] as const).map((format) => (
            <Button
              key={format}
              variant="outline"
              size="lg"
              disabled={exporting !== null}
              onClick={() => void runExport(format, () => fetchAllMatching(listParams))}
              aria-label={`Export products as ${EXPORT_FORMAT_LABELS[format]}`}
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

      {filtersOpen ? (
        <ProductFilterPanel id={FILTER_PANEL_ID} filters={filters} onChange={setFilters} />
      ) : null}

      {/* Catalog table */}
      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {productsQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading products"
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : productsQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load products</p>
              <p className="text-walnut text-xs">
                {errorMessage(productsQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void productsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Package className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">No products found</h2>
              <p className="text-walnut text-sm">
                {hasNarrowing
                  ? 'Nothing matches these filters. Try a different search or clear the filters.'
                  : 'Add your first fragrance to start the catalog.'}
              </p>
            </div>
            {!hasNarrowing && !isReadOnly ? (
              <Link href="/products/new">
                <Button variant="save" size="sm">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Product
                </Button>
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <ProductsTable
              items={items}
              selectedIds={new Set(selected.keys())}
              onToggle={toggleOne}
              onTogglePage={togglePage}
              selectable
              onTogglePublish={(item) => void handleTogglePublish(item)}
              pendingIds={pendingIds}
              onView={setViewing}
            />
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
                    disabled={page <= 1 || productsQuery.isFetching}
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
                    disabled={page >= meta.totalPages || productsQuery.isFetching}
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

      {viewing ? <ProductSummaryDialog item={viewing} onClose={() => setViewing(null)} /> : null}

      {selected.size > 0 ? (
        <BulkActionBar
          count={selected.size}
          busy={busy || exporting !== null}
          canManage={!isReadOnly}
          onExport={(format) => void runExport(format, async () => [...selected.values()])}
          onSetStatus={canPublish ? (isActive) => void handleBulkStatus(isActive) : undefined}
          onDelete={() => void handleBulkDelete()}
          onClear={() => setSelected(new Map())}
        />
      ) : null}
    </div>
  );
}

export default function ProductsListingPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading products…</div>}>
      <ProductsPageContent />
    </React.Suspense>
  );
}
