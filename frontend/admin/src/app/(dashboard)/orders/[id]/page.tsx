'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Pencil,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OrderDetail } from '@/components/orders/order-detail';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { OrderStatusDialog } from '@/components/orders/order-status-dialog';
import { OrderTrashDialog, type OrderTrashAction } from '@/components/orders/order-trash-dialog';
import { INVOICE_PAGE_READY } from '@/components/orders/orders-table';
import { adminOrderKeys, getAdminOrder } from '@/lib/admin-orders-client';
import { ORDER_SOURCE_LABELS, formatOrderDateTime } from '@/lib/order-list-format';
import { statusChangeOptions } from '@/lib/order-status-change';
import { ApiError } from '@/lib/query-client';
import { useCan } from '@/lib/use-admin-session';

export default function OrderDetailPage(): React.JSX.Element {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const router = useRouter();
  const [changingStatus, setChangingStatus] = React.useState(false);
  const [trashAction, setTrashAction] = React.useState<OrderTrashAction | null>(null);

  const orderQuery = useQuery({
    queryKey: adminOrderKeys.detail(id),
    queryFn: () => getAdminOrder(id),
    enabled: Boolean(id),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
  });
  const order = orderQuery.data;
  const inTrash = Boolean(order?.deletedAt);
  const canEdit = useCan('orders.edit');
  const canTrash = useCan('orders.trash');
  const canDelete = useCan('orders.delete');
  const canChange =
    useCan('orders.status') && order && !inTrash
      ? statusChangeOptions(order.status).length > 0
      : false;

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <Link
        href="/orders"
        className="text-walnut hover:text-espresso inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All orders
      </Link>

      {orderQuery.isLoading ? (
        <div className="space-y-4" role="status" aria-busy="true" aria-label="Loading order">
          <div className="bg-linen h-10 w-72 animate-pulse rounded-md" />
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="bg-linen h-80 animate-pulse rounded-lg lg:col-span-2" />
            <div className="bg-linen h-80 animate-pulse rounded-lg" />
          </div>
        </div>
      ) : orderQuery.isError || !order ? (
        <div className="border-strong bg-paper flex flex-col items-center gap-3 rounded-lg border p-10 text-center">
          <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
          <p className="text-espresso text-sm font-semibold">
            {orderQuery.error instanceof ApiError && orderQuery.error.status === 404
              ? 'Order not found'
              : 'Couldn’t load this order'}
          </p>
          <p className="text-walnut text-xs">
            {orderQuery.error instanceof Error ? orderQuery.error.message : ''}
          </p>
          <Button variant="outline" size="sm" onClick={() => void orderQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-espresso text-2xl font-bold tracking-tight">
                  {order.orderNumber}
                </h1>
                <OrderStatusBadge status={order.status} className="text-sm" />
              </div>
              <p className="text-walnut mt-1 text-sm">
                Placed {formatOrderDateTime(order.createdAt)} · {ORDER_SOURCE_LABELS[order.source]}{' '}
                order
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {INVOICE_PAGE_READY ? (
                <a
                  href={`/orders/${order.id}/invoice`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-strong bg-paper text-walnut hover:bg-btn-gray hover:text-espresso inline-flex h-10 items-center gap-2 rounded-md border px-5 text-sm"
                >
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                  Print invoice
                </a>
              ) : (
                <Button variant="outline" size="lg" disabled title="Invoice coming soon">
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                  Print invoice
                </Button>
              )}
              {!inTrash && canEdit ? (
                <Link
                  href={`/orders/${order.id}/edit`}
                  className="border-strong bg-paper text-walnut hover:bg-btn-gray hover:text-espresso inline-flex h-10 items-center gap-2 rounded-md border px-5 text-sm"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit order
                </Link>
              ) : null}
              {!inTrash && canTrash ? (
                <Button
                  variant="outline"
                  size="lg"
                  className="text-status-danger-ink"
                  onClick={() => setTrashAction('trash')}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Move to trash
                </Button>
              ) : null}
              {canChange ? (
                <Button variant="save" size="lg" onClick={() => setChangingStatus(true)}>
                  Change status
                </Button>
              ) : null}
            </div>
          </div>

          {inTrash ? (
            <div
              role="status"
              className="bg-status-danger-bg text-status-danger-ink flex flex-wrap items-center justify-between gap-3 rounded-lg p-4 text-sm"
            >
              <p>
                <span className="font-semibold">This order is in the trash</span>
                {order.deletedAt ? ` since ${formatOrderDateTime(order.deletedAt)}` : ''}
                {order.deletedBy?.name ? `, moved by ${order.deletedBy.name}` : ''}. It is hidden
                from All Orders and can’t change status until restored.
              </p>
              <div className="flex flex-wrap gap-2">
                {canTrash ? (
                  <Button variant="save" size="md" onClick={() => setTrashAction('restore')}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Restore
                  </Button>
                ) : null}
                {canDelete ? (
                  <Button variant="danger" size="md" onClick={() => setTrashAction('delete')}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete permanently
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          <OrderDetail order={order} />

          {changingStatus ? (
            <OrderStatusDialog orders={[order]} onClose={() => setChangingStatus(false)} />
          ) : null}
          {trashAction ? (
            <OrderTrashDialog
              action={trashAction}
              orders={[{ id: order.id, orderNumber: order.orderNumber, status: order.status }]}
              onClose={() => setTrashAction(null)}
              onDone={(doneIds) => {
                // A permanently deleted order has no page any more.
                if (trashAction === 'delete' && doneIds.includes(order.id)) {
                  router.push('/orders/trash');
                }
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
