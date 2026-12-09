'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  RefreshCw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import type { AdminOrderListItem, OrderStatus } from '@ruvlora/shared';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  OrderFilterPanel,
  countPanelFilters,
  type OrderPanelFilters,
} from '@/components/orders/order-filter-panel';
import { NewOrdersNotice } from '@/components/orders/new-orders-notice';
import { OrderStatsCards } from '@/components/orders/order-stats-cards';
import { OrdersBulkBar } from '@/components/orders/orders-bulk-bar';
import { useOrderStatusChanger } from '@/components/orders/order-status-actions';
import {
  OrderTrashDialog,
  type OrderTrashAction,
  type OrderTrashTarget,
} from '@/components/orders/order-trash-dialog';
import { OrderCardList } from '@/components/orders/order-card-list';
import { OrdersTable } from '@/components/orders/orders-table';
import {
  adminOrderKeys,
  listAdminOrders,
  type AdminOrderListParams,
} from '@/lib/admin-orders-client';
import { recheckFraud } from '@/lib/admin-fraud-check-client';
import { listShowsNewOrders, useNewOrders } from '@/lib/new-orders';
import { ORDER_STATUS_LABELS, orderListHref, parseOrderListUrl } from '@/lib/order-list-format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;
const FILTER_PANEL_ID = 'order-filters';
const STATUS_TABS: ReadonlyArray<OrderStatus | 'all'> = [
  'all',
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
];

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

function OrdersPageContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlKey = searchParams?.toString() ?? '';
  const filters = React.useMemo(() => parseOrderListUrl(new URLSearchParams(urlKey)), [urlKey]);
  const statuses = filters.status ?? [];

  const [search, setSearch] = React.useState(filters.q ?? '');
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  /** Selected orders, kept across pages and filters (in the order they were picked). */
  const [selected, setSelected] = React.useState<readonly OrderTrashTarget[]>([]);
  const selectedIds = React.useMemo(() => selected.map((o) => o.id), [selected]);
  const selectedSet = React.useMemo(() => new Set(selectedIds), [selectedIds]);
  /** Open confirmation dialog (trash one order or the selection). */
  const [dialog, setDialog] = React.useState<{
    action: OrderTrashAction;
    orders: readonly OrderTrashTarget[];
  } | null>(null);

  /** Status changes keep the selection (e.g. to print next) with the new status. */
  const statusChanger = useOrderStatusChanger({
    onDone: (doneIds, status) =>
      setSelected((prev) => prev.map((o) => (doneIds.includes(o.id) ? { ...o, status } : o))),
  });

  /** Replace the URL with new filters; any change except paging goes back to page 1. */
  const navigate = React.useCallback(
    (next: AdminOrderListParams) => {
      router.replace(orderListHref(next), { scroll: false });
    },
    [router],
  );

  // Debounced search box -> URL.
  React.useEffect(() => {
    const q = search.trim();
    if (q === (filters.q ?? '')) return;
    const timer = setTimeout(
      () => navigate({ ...filters, q: q || undefined, page: undefined }),
      300,
    );
    return () => clearTimeout(timer);
  }, [search, filters, navigate]);

  // Keep the box in sync when the URL changes (sidebar link, back/forward).
  React.useEffect(() => {
    setSearch(filters.q ?? '');
  }, [filters.q]);

  const listParams: AdminOrderListParams = { ...filters, limit: PAGE_SIZE };
  const ordersQuery = useQuery({
    queryKey: adminOrderKeys.list(listParams),
    queryFn: () => listAdminOrders(listParams),
    placeholderData: (previous) => previous,
  });

  const queryClient = useQueryClient();
  const newOrders = useNewOrders();
  const showsNewOrders = listShowsNewOrders(listParams);
  const markSeenRef = React.useRef(newOrders.markSeen);
  markSeenRef.current = newOrders.markSeen;
  // A fresh load of a view that includes new storefront orders means the admin has seen them.
  // Keyed on the list's load time only, so a later poll keeps its notice until the next load.
  const listLoadedAt = ordersQuery.isPlaceholderData ? 0 : ordersQuery.dataUpdatedAt;
  React.useEffect(() => {
    if (showsNewOrders && listLoadedAt > 0) markSeenRef.current();
  }, [showsNewOrders, listLoadedAt]);

  const showNewOrders = (): void => {
    newOrders.markSeen();
    if (showsNewOrders) {
      void queryClient.invalidateQueries({ queryKey: [...adminOrderKeys.all, 'list'] });
    } else {
      navigate({});
    }
  };

  const runFraudCheck = async (order: AdminOrderListItem): Promise<void> => {
    try {
      await recheckFraud(order.id);
      await queryClient.invalidateQueries({ queryKey: [...adminOrderKeys.all, 'list'] });
    } catch (error) {
      toast.error(errorMessage(error, 'Could not run the courier check.'));
    }
  };

  const items = ordersQuery.data?.items ?? [];
  const meta = ordersQuery.data?.meta;
  const counts = ordersQuery.data?.statusCounts;

  const panelFilters: OrderPanelFilters = {
    from: filters.from,
    to: filters.to,
    zoneId: filters.zoneId,
    source: filters.source,
    risk: filters.risk,
    sort: filters.sort,
  };
  const panelCount = countPanelFilters(panelFilters);
  const hasNarrowing = Boolean(filters.q || statuses.length || panelCount);

  const toTarget = (o: AdminOrderListItem): OrderTrashTarget => ({
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
  });
  const toggleOne = (id: string): void =>
    setSelected((prev) => {
      if (prev.some((o) => o.id === id)) return prev.filter((o) => o.id !== id);
      const order = items.find((o) => o.id === id);
      return order ? [...prev, toTarget(order)] : prev;
    });
  const togglePage = (selectAll: boolean): void =>
    setSelected((prev) => {
      const pageIds = new Set(items.map((o) => o.id));
      if (!selectAll) return prev.filter((o) => !pageIds.has(o.id));
      const have = new Set(prev.map((o) => o.id));
      return [...prev, ...items.filter((o) => !have.has(o.id)).map(toTarget)];
    });
  const openAction = (action: OrderTrashAction, order: AdminOrderListItem): void =>
    setDialog({ action, orders: [toTarget(order)] });

  const setStatuses = (next: readonly OrderStatus[]): void =>
    navigate({ ...filters, status: next.length ? [...next] : undefined, page: undefined });

  const activeTab = statuses.length === 0 ? 'all' : statuses.length === 1 ? statuses[0] : null;

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div>
        <h1 className="text-espresso text-2xl font-bold tracking-tight">Orders</h1>
        <p className="text-walnut mt-1 text-sm">
          {activeTab === 'pending'
            ? 'Pending confirmation: call these customers before dispatch'
            : 'All orders from the storefront'}
        </p>
      </div>

      <NewOrdersNotice count={newOrders.count} onShow={showNewOrders} />

      <OrderStatsCards
        counts={counts}
        isLoading={ordersQuery.isLoading}
        activeStatuses={statuses}
        onSelect={setStatuses}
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
            aria-label="Search orders by order ID, name, email or phone"
            placeholder="Search order ID, name, email or phone"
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
          {panelCount > 0 ? (
            <span className="bg-espresso rounded-sm px-1.5 text-xs text-white tabular-nums">
              {panelCount}
            </span>
          ) : null}
        </Button>

        <div
          role="tablist"
          aria-label="Order status"
          className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
        >
          {STATUS_TABS.map((tab) => {
            const count = counts ? (tab === 'all' ? counts.all : counts[tab]) : undefined;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setStatuses(tab === 'all' ? [] : [tab])}
                className={cn(
                  'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-3 text-sm whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                  activeTab === tab
                    ? 'bg-paper text-espresso font-medium shadow-sm'
                    : 'text-walnut hover:text-espresso',
                )}
              >
                {tab === 'all' ? 'All' : ORDER_STATUS_LABELS[tab]}
                {count !== undefined ? (
                  <span className="text-muted ml-1.5 text-xs tabular-nums">{count}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {filtersOpen ? (
        <OrderFilterPanel
          id={FILTER_PANEL_ID}
          filters={panelFilters}
          onChange={(next) =>
            navigate({ q: filters.q, status: filters.status, ...next, page: undefined })
          }
        />
      ) : null}

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {ordersQuery.isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-busy="true" aria-label="Loading orders">
            {Array.from({ length: 6 }).map((_, i) => (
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
            <ShoppingBag className="text-muted h-10 w-10" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-espresso text-base font-semibold">
                {hasNarrowing ? 'No matching orders' : 'No orders yet'}
              </h2>
              <p className="text-walnut text-sm">
                {hasNarrowing
                  ? 'Nothing matches these filters. Try a different search or clear the filters.'
                  : 'Orders placed on the storefront will appear here.'}
              </p>
            </div>
            {hasNarrowing ? (
              <Button variant="outline" size="sm" onClick={() => navigate({})}>
                Clear search and filters
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="hidden min-[1360px]:block">
              <OrdersTable
                items={items}
                selectedIds={selectedSet}
                onToggle={toggleOne}
                onTogglePage={togglePage}
                onAction={openAction}
                onStatusPick={statusChanger.request}
                onFraudCheck={runFraudCheck}
              />
            </div>
            <div className="min-[1360px]:hidden">
              <OrderCardList
                items={items}
                selectedIds={selectedSet}
                onToggle={toggleOne}
                onAction={openAction}
                onStatusPick={statusChanger.request}
              />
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
                    onClick={() => navigate({ ...filters, page: meta.page - 1 })}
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
                    onClick={() => navigate({ ...filters, page: meta.page + 1 })}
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
      {selected.length > 0 ? (
        <OrdersBulkBar
          selectedIds={selectedIds}
          onClear={() => setSelected([])}
          onTrash={() => setDialog({ action: 'trash', orders: selected })}
          onMarkStatus={(status) => statusChanger.request(selected, status)}
        />
      ) : null}
      {statusChanger.element}
      {dialog ? (
        <OrderTrashDialog
          action={dialog.action}
          orders={dialog.orders}
          onClose={() => setDialog(null)}
          onDone={(doneIds) => setSelected((prev) => prev.filter((o) => !doneIds.includes(o.id)))}
        />
      ) : null}
    </div>
  );
}

export default function OrdersListingPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading orders…</div>}>
      <OrdersPageContent />
    </React.Suspense>
  );
}
