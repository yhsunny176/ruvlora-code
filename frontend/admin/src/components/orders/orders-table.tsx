'use client';

import * as React from 'react';
import Link from 'next/link';
import { Eye, Loader2, Pencil, ReceiptText, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import type { AdminOrderListItem, OrderStatus } from '@ruvlora/shared';
import { OrderRowMenu } from '@/components/orders/order-row-menu';
import { OrderStatusMenu } from '@/components/orders/order-status-actions';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { FraudCheckBadge } from '@/components/orders/fraud-check-badge';
import type { StatusTarget } from '@/components/orders/order-status-dialog';
import type { OrderTrashAction } from '@/components/orders/order-trash-dialog';
import { ORDER_SOURCE_LABELS, formatOrderDateTime } from '@/lib/order-list-format';
import { useCan } from '@/lib/use-admin-session';
import { cn, formatBdt } from '@/lib/utils';

/** The invoice page (`/orders/[id]/invoice`) is live; set false to hide invoice links. */
export const INVOICE_PAGE_READY = true;

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none';

/** Items of the "⋯" menu on an active order (Edit is added with the edit page). */
export function orderMenuItems(
  order: AdminOrderListItem,
  onAction: (action: OrderTrashAction, order: AdminOrderListItem) => void,
  can: { edit: boolean; trash: boolean },
) {
  return [
    ...(can.edit ? [{ label: 'Edit order', icon: Pencil, to: `/orders/${order.id}/edit` }] : []),
    ...(can.trash
      ? [
          {
            label: 'Move to trash',
            icon: Trash2,
            danger: true,
            onSelect: () => onAction('trash', order),
          },
        ]
      : []),
  ];
}

/** Which order row actions the signed-in admin may use. */
export function useOrderRowPermissions() {
  return {
    edit: useCan('orders.edit'),
    trash: useCan('orders.trash'),
    delete: useCan('orders.delete'),
    status: useCan('orders.status'),
    fraudCheck: useCan('fraudCheck.order'),
  };
}

const th = 'px-1.5 py-3.5 font-semibold whitespace-nowrap';
const td = 'px-1.5 py-3 align-top';
/** Expanded rows: every item gets two lines so product, variant and qty stay aligned. */
const itemLine = 'min-h-10';

/** Fraud Status cell: the risk chip, or a "Check" button when there is no (usable) result. */
function FraudStatusCell({
  order,
  onCheck,
}: {
  order: AdminOrderListItem;
  onCheck?: ((order: AdminOrderListItem) => Promise<unknown>) | undefined;
}): React.JSX.Element {
  const [busy, setBusy] = React.useState(false);
  const check = order.fraudCheck;
  if (check?.status === 'disabled') return <span className="text-muted">—</span>;
  const canCheck = Boolean(onCheck) && (!check || check.status === 'failed');
  return (
    <div className="flex flex-col items-start gap-1">
      {check ? (
        <FraudCheckBadge check={check} />
      ) : canCheck ? null : (
        <span className="text-muted text-xs whitespace-nowrap">Not checked</span>
      )}
      {canCheck ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onCheck!(order).finally(() => setBusy(false));
          }}
          aria-label={`Run fraud check for ${order.orderNumber}`}
          className="border-strong text-espresso hover:bg-btn-gray focus-visible:ring-focus-ring inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {busy ? 'Checking…' : check ? 'Check again' : 'Check'}
        </button>
      ) : null}
    </div>
  );
}

const checkboxClass =
  'accent-btn-blue border-strong h-4 w-4 cursor-pointer rounded-sm align-middle';

export interface OrdersTableProps {
  items: AdminOrderListItem[];
  /** Pass to show tick boxes (bulk invoice printing). */
  selectedIds?: ReadonlySet<string> | undefined;
  onToggle?: ((id: string) => void) | undefined;
  onTogglePage?: ((selectAll: boolean) => void) | undefined;
  /** `trash`: restore / delete permanently instead of the usual actions. */
  mode?: 'active' | 'trash' | undefined;
  /** Opens the confirmation dialog for one order. */
  onAction?: ((action: OrderTrashAction, order: AdminOrderListItem) => void) | undefined;
  /** Adds a Reason column (cancel reason / return note) after Status. */
  showReason?: boolean | undefined;
  /** Makes the status chip a menu to move the order to any status. */
  onStatusPick?: ((orders: readonly StatusTarget[], status: OrderStatus) => void) | undefined;
  /** Shows a "Check" button in Fraud Status for orders without a courier check. */
  onFraudCheck?: ((order: AdminOrderListItem) => Promise<unknown>) | undefined;
}

export function OrdersTable({
  items,
  selectedIds,
  onToggle,
  onTogglePage,
  mode = 'active',
  onAction,
  showReason = false,
  onStatusPick,
  onFraudCheck,
}: OrdersTableProps): React.JSX.Element {
  const can = useOrderRowPermissions();
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(new Set());
  const selectable = Boolean(selectedIds && onToggle && onTogglePage);
  const headerRef = React.useRef<HTMLInputElement>(null);
  const selectedOnPage = selectedIds ? items.filter((o) => selectedIds.has(o.id)).length : 0;
  const allSelected = items.length > 0 && selectedOnPage === items.length;

  React.useEffect(() => {
    if (headerRef.current) {
      headerRef.current.indeterminate = selectedOnPage > 0 && !allSelected;
    }
  }, [selectedOnPage, allSelected]);

  const toggleExpanded = (id: string): void => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-ledger text-espresso border-b text-sm">
            {selectable ? (
              <th scope="col" className="w-9 py-3.5 pr-1 pl-4">
                <input
                  ref={headerRef}
                  type="checkbox"
                  className={checkboxClass}
                  checked={allSelected}
                  onChange={() => onTogglePage?.(!allSelected)}
                  aria-label={allSelected ? 'Deselect all on this page' : 'Select all on this page'}
                />
              </th>
            ) : null}
            <th scope="col" className={cn(th, selectable ? 'pl-1.5' : 'pl-4')}>
              Order ID
            </th>
            <th scope="col" className={th}>
              Customer
            </th>
            <th scope="col" className={th}>
              Phone
            </th>
            <th scope="col" className={th}>
              Source
            </th>
            <th scope="col" className={th}>
              Fraud Status
            </th>
            <th scope="col" className={th}>
              Product
            </th>
            <th scope="col" className={th}>
              Variant
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Qty
            </th>
            <th scope="col" className={cn(th, 'text-right')}>
              Total
            </th>
            <th scope="col" className={th}>
              Discount
            </th>
            <th scope="col" className={th}>
              Shipping
            </th>
            <th scope="col" className={th}>
              Status
            </th>
            {showReason ? (
              <th scope="col" className={th}>
                Reason
              </th>
            ) : null}
            <th scope="col" className={cn(th, 'pr-4')}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {items.map((order) => {
            const isOpen = expanded.has(order.id);
            const shownItems = isOpen ? order.items : order.items.slice(0, 1);
            const hiddenCount = order.itemCount - 1;
            return (
              <tr
                key={order.id}
                className={cn(
                  'transition-colors duration-150',
                  selectedIds?.has(order.id) ? 'bg-linen' : 'hover:bg-linen/60',
                )}
              >
                {selectable ? (
                  <td className="py-3 pr-1 pl-4 align-top">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={selectedIds?.has(order.id) ?? false}
                      onChange={() => onToggle?.(order.id)}
                      aria-label={`Select order ${order.orderNumber}`}
                    />
                  </td>
                ) : null}
                <td className={cn(td, selectable ? 'pl-1.5' : 'pl-4')}>
                  <Link
                    href={`/orders/${order.id}`}
                    className="text-espresso hover:text-amber font-medium whitespace-nowrap underline underline-offset-2"
                  >
                    {order.orderNumber}
                  </Link>
                  <span className="text-muted mt-0.5 block text-xs whitespace-nowrap tabular-nums">
                    {mode === 'trash' && order.deletedAt
                      ? `Trashed ${formatOrderDateTime(order.deletedAt)}`
                      : formatOrderDateTime(order.createdAt)}
                  </span>
                </td>
                <td className={td}>
                  <span
                    title={order.customerName}
                    className="text-espresso line-clamp-2 block max-w-24 font-medium break-words"
                  >
                    {order.customerName}
                  </span>
                </td>
                <td className={td}>
                  {/* Plain text on purpose (owner request): no tel: link. */}
                  <span className="text-espresso whitespace-nowrap tabular-nums">
                    {order.customerPhone}
                  </span>
                </td>
                <td className={td}>
                  <span
                    className={cn(
                      'inline-block rounded-sm px-1.5 py-0.5 text-sm whitespace-nowrap',
                      order.source === 'web'
                        ? 'bg-linen text-walnut'
                        : 'bg-amber-wash text-amber-deep',
                    )}
                  >
                    {ORDER_SOURCE_LABELS[order.source]}
                  </span>
                </td>
                <td className={td}>
                  <FraudStatusCell
                    order={order}
                    onCheck={mode === 'trash' || !can.fraudCheck ? undefined : onFraudCheck}
                  />
                </td>
                <td className={td}>
                  <ul className="space-y-1">
                    {shownItems.map((item, i) => (
                      <li
                        key={i}
                        title={item.productName}
                        className={cn(
                          'text-espresso line-clamp-2 max-w-32 break-words',
                          isOpen && itemLine,
                        )}
                      >
                        {item.productName}
                      </li>
                    ))}
                  </ul>
                  {hiddenCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(order.id)}
                      aria-expanded={isOpen}
                      className="text-status-info-ink focus-visible:ring-focus-ring mt-1 cursor-pointer rounded-sm text-xs font-medium hover:underline focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {isOpen ? 'Show less' : `+${hiddenCount} more`}
                    </button>
                  ) : null}
                </td>
                <td className={td}>
                  <ul className="space-y-1">
                    {shownItems.map((item, i) => (
                      <li key={i} className={cn('text-espresso min-w-22', isOpen && itemLine)}>
                        {item.variantLabel}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className={cn(td, 'text-right tabular-nums')}>
                  {isOpen && order.itemCount > 1 ? (
                    <ul className="space-y-1">
                      {shownItems.map((item, i) => (
                        <li key={i} className={cn('text-espresso', itemLine)}>
                          {item.quantity}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-espresso" title={`${order.totalQuantity} units in total`}>
                      {order.totalQuantity}
                    </span>
                  )}
                </td>
                <td
                  className={cn(
                    td,
                    'text-espresso text-right font-medium whitespace-nowrap tabular-nums',
                  )}
                >
                  {formatBdt(order.totalAmount)}
                </td>
                <td className={td}>
                  <span
                    className={cn(
                      'inline-block rounded-sm px-1.5 py-0.5 text-sm whitespace-nowrap tabular-nums',
                      order.discountTotal > 0
                        ? 'bg-status-warning-bg text-status-warning-ink font-medium'
                        : 'bg-linen text-walnut',
                    )}
                  >
                    {order.discountTotal > 0 ? formatBdt(order.discountTotal) : 'None'}
                  </span>
                </td>
                <td className={cn(td, 'text-espresso max-w-20')}>
                  {order.shippingMethod ?? <span className="text-muted">—</span>}
                </td>
                <td className={td}>
                  {onStatusPick && can.status && mode !== 'trash' ? (
                    <OrderStatusMenu order={order} onPick={onStatusPick} />
                  ) : (
                    <OrderStatusBadge status={order.status} />
                  )}
                </td>
                {showReason ? (
                  <td className={cn(td, 'max-w-48')}>
                    {order.reason ? (
                      <span title={order.reason} className="text-espresso line-clamp-3 break-words">
                        {order.reason}
                      </span>
                    ) : (
                      <span className="text-muted">No reason given</span>
                    )}
                  </td>
                ) : null}
                <td className={cn(td, 'pr-4')}>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/orders/${order.id}`}
                      className={iconButtonClass}
                      aria-label={`View order ${order.orderNumber}`}
                      title="View order"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    {mode === 'trash' ? (
                      <>
                        {can.trash ? (
                          <button
                            type="button"
                            className={iconButtonClass}
                            onClick={() => onAction?.('restore', order)}
                            aria-label={`Restore order ${order.orderNumber}`}
                            title="Restore"
                          >
                            <RotateCcw className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : null}
                        {can.delete ? (
                          <button
                            type="button"
                            className={cn(
                              iconButtonClass,
                              'hover:bg-status-danger-bg hover:text-status-danger-ink',
                            )}
                            onClick={() => onAction?.('delete', order)}
                            aria-label={`Delete order ${order.orderNumber} permanently`}
                            title="Delete permanently"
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
                            className={iconButtonClass}
                            aria-label={`Open the invoice for ${order.orderNumber} (new tab)`}
                            title="Invoice"
                          >
                            <ReceiptText className="h-4 w-4" aria-hidden="true" />
                          </a>
                        ) : null}
                        {onAction && (can.edit || can.trash) ? (
                          <OrderRowMenu
                            label={`More actions for ${order.orderNumber}`}
                            items={orderMenuItems(order, onAction, can)}
                          />
                        ) : null}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
