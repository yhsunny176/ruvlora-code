'use client';

import * as React from 'react';
import Link from 'next/link';
import { Eye, ReceiptText, RotateCcw, Trash2 } from 'lucide-react';
import type { AdminOrderListItem, OrderStatus } from '@ruvlora/shared';
import { OrderStatusMenu } from '@/components/orders/order-status-actions';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { FraudCheckBadge } from '@/components/orders/fraud-check-badge';
import type { StatusTarget } from '@/components/orders/order-status-dialog';
import { OrderRowMenu } from '@/components/orders/order-row-menu';
import type { OrderTrashAction } from '@/components/orders/order-trash-dialog';
import {
  INVOICE_PAGE_READY,
  orderMenuItems,
  useOrderRowPermissions,
} from '@/components/orders/orders-table';
import { ORDER_SOURCE_LABELS, formatOrderDateTime } from '@/lib/order-list-format';
import { cn, formatBdt } from '@/lib/utils';

const actionClass =
  'border-strong text-espresso hover:bg-btn-gray focus-visible:ring-focus-ring inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md border text-sm focus-visible:ring-2 focus-visible:outline-none';

/** Orders as cards below 1360px (the 12-column table needs more room beside the sidebar). */
export function OrderCardList({
  items,
  selectedIds,
  onToggle,
  mode = 'active',
  onAction,
  showReason = false,
  onStatusPick,
}: {
  items: AdminOrderListItem[];
  selectedIds?: ReadonlySet<string> | undefined;
  onToggle?: ((id: string) => void) | undefined;
  mode?: 'active' | 'trash' | undefined;
  onAction?: ((action: OrderTrashAction, order: AdminOrderListItem) => void) | undefined;
  /** Shows the cancel reason / return note. */
  showReason?: boolean | undefined;
  /** Makes the status chip a menu to move the order to any status. */
  onStatusPick?: ((orders: readonly StatusTarget[], status: OrderStatus) => void) | undefined;
}): React.JSX.Element {
  const can = useOrderRowPermissions();
  return (
    <ul className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4">
      {items.map((order) => (
        <li key={order.id} className="border-ledger bg-paper flex flex-col rounded-lg border p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={`/orders/${order.id}`}
                className="text-espresso hover:text-amber font-semibold underline underline-offset-2"
              >
                {order.orderNumber}
              </Link>
              <p className="text-muted text-xs tabular-nums">
                {mode === 'trash' && order.deletedAt
                  ? `Trashed ${formatOrderDateTime(order.deletedAt)}`
                  : formatOrderDateTime(order.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onStatusPick && can.status && mode !== 'trash' ? (
                <OrderStatusMenu order={order} onPick={onStatusPick} />
              ) : (
                <OrderStatusBadge status={order.status} />
              )}
              {selectedIds && onToggle ? (
                <label className="-m-2 inline-flex cursor-pointer p-2">
                  <input
                    type="checkbox"
                    className="accent-btn-blue h-5 w-5 cursor-pointer"
                    checked={selectedIds.has(order.id)}
                    onChange={() => onToggle(order.id)}
                    aria-label={`Select order ${order.orderNumber}`}
                  />
                </label>
              ) : null}
            </div>
          </div>

          <div className="mt-3">
            <p className="text-espresso font-medium break-words">
              {order.customerName}
              <span
                className={cn(
                  'ml-2 rounded-sm px-1.5 text-xs font-normal',
                  order.source === 'web' ? 'bg-linen text-walnut' : 'bg-amber-wash text-amber-deep',
                )}
              >
                {ORDER_SOURCE_LABELS[order.source]}
              </span>
            </p>
            {/* Plain text on purpose (owner request): no tel: link. */}
            <p className="text-espresso text-sm tabular-nums">{order.customerPhone}</p>
            <FraudCheckBadge check={order.fraudCheck} className="mt-1" />
            {order.customerEmail ? (
              <p className="text-walnut truncate text-sm">{order.customerEmail}</p>
            ) : null}
          </div>

          <ul className="border-ledger mt-3 space-y-1 border-t pt-3 text-sm">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="text-espresso min-w-0">
                  {item.productName}
                  <span className="text-walnut"> · {item.variantLabel}</span>
                </span>
                <span className="text-espresso shrink-0 tabular-nums">× {item.quantity}</span>
              </li>
            ))}
          </ul>

          <dl className="border-ledger mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-sm">
            <div>
              <dt className="text-walnut text-xs">Total</dt>
              <dd className="text-espresso font-semibold tabular-nums">
                {formatBdt(order.totalAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-walnut text-xs">Discount</dt>
              <dd className="text-espresso tabular-nums">
                {order.discountTotal > 0 ? formatBdt(order.discountTotal) : 'None'}
              </dd>
            </div>
            <div>
              <dt className="text-walnut text-xs">Shipping</dt>
              <dd className="text-espresso">{order.shippingMethod ?? '—'}</dd>
            </div>
          </dl>

          {showReason ? (
            <div className="border-ledger mt-3 border-t pt-3 text-sm">
              <p className="text-walnut text-xs">Reason</p>
              <p className={order.reason ? 'text-espresso break-words' : 'text-muted'}>
                {order.reason || 'No reason given'}
              </p>
            </div>
          ) : null}

          <div className="mt-auto flex gap-2 pt-4">
            <Link
              href={`/orders/${order.id}`}
              className={actionClass}
              aria-label={`View order ${order.orderNumber}`}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              View
            </Link>
            {mode === 'trash' ? (
              <>
                {can.trash ? (
                  <button
                    type="button"
                    onClick={() => onAction?.('restore', order)}
                    className={`${actionClass} max-w-12`}
                    aria-label={`Restore order ${order.orderNumber}`}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
                {can.delete ? (
                  <button
                    type="button"
                    onClick={() => onAction?.('delete', order)}
                    className={`${actionClass} text-status-danger-ink max-w-12`}
                    aria-label={`Delete order ${order.orderNumber} permanently`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </>
            ) : (
              <>
                {INVOICE_PAGE_READY ? (
                  <a
                    href={`/orders/${order.id}/invoice`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${actionClass} max-w-12`}
                    aria-label={`Open the invoice for ${order.orderNumber} (new tab)`}
                  >
                    <ReceiptText className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : null}
                {onAction && (can.edit || can.trash) ? (
                  <OrderRowMenu
                    label={`More actions for ${order.orderNumber}`}
                    items={orderMenuItems(order, onAction, can)}
                    className="border-strong h-10 w-12 shrink-0 border"
                  />
                ) : null}
              </>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
