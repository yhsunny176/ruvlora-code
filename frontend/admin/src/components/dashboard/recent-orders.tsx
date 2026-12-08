'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, Loader2 } from 'lucide-react';
import type { AdminOrderListItem, OrderStatus } from '@ruvlora/shared';
import { adminOrderKeys, listAdminOrders } from '@/lib/admin-orders-client';
import { DASHBOARD_ORDER_TABS, dashboardOrderExportRows, formatDashDate } from '@/lib/dashboard';
import { ORDER_SOURCE_LABELS, ORDER_STATUS_LABELS } from '@/lib/order-list-format';
import { EXPORT_FORMAT_LABELS, exportRows, type ProductExportFormat } from '@/lib/product-export';
import { cn } from '@/lib/utils';

const ROWS = 6;
/** Most orders one download fetches (100 per request). */
const EXPORT_MAX = 2000;

/** Solid status pills from the dashboard design. */
export const DASH_STATUS_PILL: Record<OrderStatus, string> = {
  pending: 'bg-kpi-magenta',
  confirmed: 'bg-dash-green',
  processing: 'bg-kpi-purple',
  shipped: 'bg-dash-orange',
  delivered: 'bg-kpi-blue',
  returned: 'bg-dash-slate',
  cancelled: 'bg-dash-crimson',
};

export function DashStatusPill({ status }: { status: OrderStatus }): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-block rounded px-1 text-base leading-[25px] whitespace-nowrap text-white',
        DASH_STATUS_PILL[status],
      )}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

async function fetchAllOrders(status: OrderStatus): Promise<AdminOrderListItem[]> {
  const all: AdminOrderListItem[] = [];
  for (let page = 1; all.length < EXPORT_MAX; page += 1) {
    const res = await listAdminOrders({ status: [status], page, limit: 100 });
    all.push(...res.items);
    if (page >= res.meta.totalPages) break;
  }
  return all.slice(0, EXPORT_MAX);
}

export function DashboardOrders(): React.JSX.Element {
  const [status, setStatus] = React.useState<OrderStatus>('pending');
  const [exporting, setExporting] = React.useState<ProductExportFormat | null>(null);
  const params = { status: [status], limit: ROWS };
  const query = useQuery({
    queryKey: adminOrderKeys.list(params),
    queryFn: () => listAdminOrders(params),
    placeholderData: (previous) => previous,
    refetchInterval: 60_000,
  });
  const items = query.data?.items ?? [];
  const total = query.data?.meta.total ?? 0;
  const tabLabel = DASHBOARD_ORDER_TABS.find((t) => t.status === status)?.label ?? status;

  const download = async (format: ProductExportFormat): Promise<void> => {
    setExporting(format);
    try {
      const orders = await fetchAllOrders(status);
      if (orders.length === 0) {
        toast.info(`No ${ORDER_STATUS_LABELS[status].toLowerCase()} orders to download.`);
        return;
      }
      const stamp = new Date().toISOString().slice(0, 10);
      await exportRows(dashboardOrderExportRows(orders), format, {
        filename: `ruvlora-orders-${status}-${stamp}`,
        title: `Ruvlora ${ORDER_STATUS_LABELS[status].toLowerCase()} orders`,
        sheet: `${ORDER_STATUS_LABELS[status]} orders`,
      });
      toast.success(
        `Downloaded ${orders.length} ${orders.length === 1 ? 'order' : 'orders'} as ${EXPORT_FORMAT_LABELS[format]}.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Download failed. Please try again.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <section aria-labelledby="dash-orders-title">
      <h2 id="dash-orders-title" className="text-dash-ink text-xl font-medium">
        Order Overview
      </h2>

      <div
        role="tablist"
        aria-label="Order status"
        className="mt-5 flex gap-x-6 gap-y-2 overflow-x-auto pb-1 whitespace-nowrap"
      >
        {DASHBOARD_ORDER_TABS.map((tab) => (
          <button
            key={tab.status}
            type="button"
            role="tab"
            aria-selected={status === tab.status}
            onClick={() => setStatus(tab.status)}
            className={cn(
              'focus-visible:ring-focus-ring cursor-pointer rounded-sm text-base transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
              status === tab.status ? 'text-kpi-blue' : 'text-muted hover:text-dash-ink',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="border-dash-border mt-5 overflow-hidden rounded-lg border bg-white">
        {query.isLoading ? (
          <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading orders">
            {Array.from({ length: ROWS }).map((_, i) => (
              <div key={i} className="bg-btn-gray h-9 animate-pulse rounded" />
            ))}
          </div>
        ) : query.isError ? (
          <p className="text-dash-slate p-6 text-sm">
            Couldn’t load orders.{' '}
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="text-kpi-blue cursor-pointer underline"
            >
              Retry
            </button>
          </p>
        ) : items.length === 0 ? (
          <p className="text-dash-slate p-6 text-sm">No {tabLabel.toLowerCase()} orders.</p>
        ) : (
          <>
            {/* md+: table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] border-collapse text-left text-base">
                <thead>
                  <tr className="border-dash-border text-dash-ink border-b">
                    <th scope="col" className="py-3.5 pr-3 pl-4 font-medium">
                      Order ID
                    </th>
                    <th scope="col" className="px-3 py-3.5 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-3.5 font-medium">
                      Name
                    </th>
                    <th scope="col" className="px-3 py-3.5 font-medium">
                      Phone
                    </th>
                    <th scope="col" className="px-3 py-3.5 font-medium">
                      Order Method
                    </th>
                    <th scope="col" className="py-3.5 pr-4 pl-3 font-medium">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-dash-border text-dash-slate divide-y">
                  {items.map((order) => (
                    <tr key={order.id}>
                      <td className="py-4 pr-3 pl-4 whitespace-nowrap">
                        <Link
                          href={`/orders/${order.id}`}
                          className="hover:text-dash-ink underline-offset-2 hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap tabular-nums">
                        {formatDashDate(order.createdAt)}
                      </td>
                      <td className="max-w-36 truncate px-3 py-4" title={order.customerName}>
                        {order.customerName}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap tabular-nums">
                        <a href={`tel:${order.customerPhone}`} className="hover:text-dash-ink">
                          {order.customerPhone}
                        </a>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        {ORDER_SOURCE_LABELS[order.source]}
                      </td>
                      <td className="py-4 pr-4 pl-3">
                        <DashStatusPill status={order.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* below md: cards */}
            <ul className="divide-dash-border divide-y md:hidden">
              {items.map((order) => (
                <li key={order.id} className="space-y-1 p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/orders/${order.id}`}
                      className="text-dash-ink font-medium underline underline-offset-2"
                    >
                      {order.orderNumber}
                    </Link>
                    <DashStatusPill status={order.status} />
                  </div>
                  <p className="text-dash-slate truncate">
                    {order.customerName} ·{' '}
                    <a href={`tel:${order.customerPhone}`} className="tabular-nums">
                      {order.customerPhone}
                    </a>
                  </p>
                  <p className="text-muted text-xs">
                    {formatDashDate(order.createdAt)} · {ORDER_SOURCE_LABELS[order.source]}
                  </p>
                </li>
              ))}
            </ul>

            {total > items.length ? (
              <div className="border-dash-border border-t px-4 py-3 text-sm">
                <Link
                  href={`/orders?status=${status}`}
                  className="text-kpi-blue underline-offset-2 hover:underline"
                >
                  See all {total} {tabLabel.toLowerCase()} orders →
                </Link>
              </div>
            ) : null}
          </>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 px-3">
        <span className="text-dash-ink text-base font-medium">Download Reports:</span>
        <div className="flex flex-wrap gap-3">
          {(['xlsx', 'csv', 'pdf'] as const).map((format) => (
            <button
              key={format}
              type="button"
              disabled={exporting !== null}
              onClick={() => void download(format)}
              aria-label={`Download ${tabLabel.toLowerCase()} orders as ${EXPORT_FORMAT_LABELS[format]}`}
              className="bg-dash-green border-dash-green hover:bg-dash-green-hover focus-visible:ring-focus-ring inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded border px-2.5 text-base text-white transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70"
            >
              {EXPORT_FORMAT_LABELS[format]}
              {exporting === format ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
