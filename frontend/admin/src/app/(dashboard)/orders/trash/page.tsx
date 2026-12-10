'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { AdminOrderListItem } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { OrderCardList } from '@/components/orders/order-card-list';
import {
  OrderTrashDialog,
  type OrderTrashAction,
  type OrderTrashTarget,
} from '@/components/orders/order-trash-dialog';
import { OrdersBulkBar } from '@/components/orders/orders-bulk-bar';
import { OrdersTable } from '@/components/orders/orders-table';
import { useCan } from '@/lib/use-admin-session';
import {
  adminOrderKeys,
  listAdminOrders,
  type AdminOrderListParams,
} from '@/lib/admin-orders-client';

const PAGE_SIZE = 20;

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export default function OrdersTrashPage(): React.JSX.Element {
  const [search, setSearch] = React.useState('');
  const [q, setQ] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<readonly OrderTrashTarget[]>([]);
  const canDelete = useCan('orders.delete');
  const [dialog, setDialog] = React.useState<{
    action: OrderTrashAction;
    orders: readonly OrderTrashTarget[];
  } | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params: AdminOrderListParams = { view: 'trash', q: q || undefined, page, limit: PAGE_SIZE };
  const trashQuery = useQuery({
    queryKey: adminOrderKeys.list(params),
    queryFn: () => listAdminOrders(params),
    placeholderData: (previous) => previous,
  });
  // Total in the trash regardless of search (for "Empty trash").
  const totalQuery = useQuery({
    queryKey: adminOrderKeys.list({ view: 'trash', limit: 1 }),
    queryFn: () => listAdminOrders({ view: 'trash', limit: 1 }),
  });
  const trashTotal = totalQuery.data?.meta.total ?? 0;

  const items = trashQuery.data?.items ?? [];
  const meta = trashQuery.data?.meta;
  const selectedIds = selected.map((o) => o.id);
  const selectedSet = new Set(selectedIds);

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

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <Link
        href="/orders"
        className="text-walnut hover:text-espresso inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All orders
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Trash</h1>
          <p className="text-walnut mt-1 text-sm">
            Orders moved to trash. Restore them to All Orders, or delete them for good.
          </p>
        </div>
        {canDelete ? (
          <Button
            variant="outline"
            size="lg"
            className="text-status-danger-ink"
            disabled={trashTotal === 0}
            onClick={() => setDialog({ action: 'empty', orders: [] })}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Empty trash{trashTotal > 0 ? ` (${trashTotal})` : ''}
          </Button>
        ) : null}
      </div>

      <div className="relative w-full sm:w-72 lg:w-80">
        <Search
          className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search the trash by order ID, name, email or phone"
          placeholder="Search order ID, name, email or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-strong bg-paper text-espresso placeholder:text-muted focus-visible:ring-focus-ring h-10 w-full rounded-md border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {trashQuery.isLoading ? (
          <div className="space-y-3 p-6" role="status" aria-busy="true" aria-label="Loading trash">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : trashQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <p className="text-espresso text-sm font-semibold">Couldn’t load the trash</p>
            <p className="text-walnut text-xs">
              {errorMessage(trashQuery.error, 'Check the API connection and retry.')}
            </p>
            <Button variant="outline" size="sm" onClick={() => void trashQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Trash2 className="text-muted h-10 w-10" aria-hidden="true" />
            <h2 className="text-espresso text-base font-semibold">
              {q ? 'No matching orders in the trash' : 'The trash is empty'}
            </h2>
            <p className="text-walnut text-sm">
              {q
                ? 'Try a different search.'
                : 'Orders you move to trash from All Orders appear here.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden min-[1360px]:block">
              <OrdersTable
                items={items}
                mode="trash"
                selectedIds={selectedSet}
                onToggle={toggleOne}
                onTogglePage={togglePage}
                onAction={openAction}
              />
            </div>
            <div className="min-[1360px]:hidden">
              <OrderCardList
                items={items}
                mode="trash"
                selectedIds={selectedSet}
                onToggle={toggleOne}
                onAction={openAction}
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
                    disabled={page <= 1 || trashQuery.isFetching}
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
                    disabled={page >= meta.totalPages || trashQuery.isFetching}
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

      {selected.length > 0 ? (
        <OrdersBulkBar
          mode="trash"
          selectedIds={selectedIds}
          onClear={() => setSelected([])}
          onRestore={() => setDialog({ action: 'restore', orders: selected })}
          onDelete={() => setDialog({ action: 'delete', orders: selected })}
        />
      ) : null}
      {dialog ? (
        <OrderTrashDialog
          action={dialog.action}
          orders={dialog.orders}
          trashCount={trashTotal}
          onClose={() => setDialog(null)}
          onDone={(doneIds) =>
            setSelected((prev) =>
              dialog.action === 'empty' ? [] : prev.filter((o) => !doneIds.includes(o.id)),
            )
          }
        />
      ) : null}
    </div>
  );
}
