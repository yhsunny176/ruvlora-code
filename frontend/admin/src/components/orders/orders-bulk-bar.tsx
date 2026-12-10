'use client';

import * as React from 'react';
import { Printer, RotateCcw, Trash2, X } from 'lucide-react';
import type { OrderStatus } from '@ruvlora/shared';
import { BulkStatusMenu } from '@/components/orders/order-status-actions';
import { MAX_BULK_INVOICES, bulkInvoicesHref } from '@/lib/invoice-batch';
import { useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';

const barButton =
  'inline-flex h-9 items-center gap-2 rounded-md bg-sidebar-surface px-3 text-sm font-medium text-sidebar-ink transition-colors duration-150 hover:bg-sidebar-border focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:outline-none cursor-pointer';

export interface OrdersBulkBarProps {
  selectedIds: readonly string[];
  onClear: () => void;
  /** `trash` shows Restore / Delete permanently instead of Print / Move to trash. */
  mode?: 'active' | 'trash' | undefined;
  onTrash?: (() => void) | undefined;
  onRestore?: (() => void) | undefined;
  onDelete?: (() => void) | undefined;
  /** Shows a "Mark as" menu to move every selected order to one status. */
  onMarkStatus?: ((status: OrderStatus) => void) | undefined;
}

/** Floating bar for selected orders (same look as the All Products bulk bar). */
export function OrdersBulkBar({
  selectedIds,
  onClear,
  mode = 'active',
  onTrash,
  onRestore,
  onDelete,
  onMarkStatus,
}: OrdersBulkBarProps): React.JSX.Element {
  const count = selectedIds.length;
  const canTrash = useCan('orders.trash');
  const canDelete = useCan('orders.delete');
  const canStatus = useCan('orders.status');
  const tooManyToPrint = count > MAX_BULK_INVOICES;
  return (
    <div
      role="region"
      aria-label="Selected orders"
      className="bg-sidebar fixed bottom-20 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-2 rounded-lg p-2.5 shadow-lg lg:bottom-6 lg:left-[calc(50%+7.5rem)]"
    >
      <span className="text-sidebar-ink px-2 text-sm font-semibold tabular-nums" aria-live="polite">
        {count} selected
      </span>
      {mode === 'trash' ? (
        <>
          {canTrash ? (
            <button type="button" className={barButton} onClick={onRestore}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Restore
            </button>
          ) : null}
          {canDelete ? (
            <button type="button" className={cn(barButton, 'hover:bg-btn-red')} onClick={onDelete}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete permanently
            </button>
          ) : null}
        </>
      ) : (
        <>
          {onMarkStatus && canStatus ? (
            <BulkStatusMenu onPick={onMarkStatus} className={barButton} />
          ) : null}
          {tooManyToPrint ? (
            <span className="text-sidebar-muted px-1 text-xs">
              Print up to {MAX_BULK_INVOICES} at a time
            </span>
          ) : (
            <a
              href={bulkInvoicesHref(selectedIds)}
              target="_blank"
              rel="noopener noreferrer"
              className={barButton}
              aria-label={`Print ${count} ${count === 1 ? 'invoice' : 'invoices'} (opens a new tab)`}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print invoices
            </a>
          )}
          {onTrash && canTrash ? (
            <button type="button" className={cn(barButton, 'hover:bg-btn-red')} onClick={onTrash}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Move to trash
            </button>
          ) : null}
        </>
      )}
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear selection"
        className="text-sidebar-muted hover:text-sidebar-ink focus-visible:ring-focus-ring ml-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
