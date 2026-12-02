'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { AdminOrderBulkResult, OrderStatus } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import {
  adminOrderKeys,
  deleteAdminOrdersPermanently,
  emptyAdminOrderTrash,
  restoreAdminOrders,
  trashAdminOrders,
} from '@/lib/admin-orders-client';
import { STOCK_HOLDING_STATUSES } from '@/lib/order-list-format';

export type OrderTrashAction = 'trash' | 'restore' | 'delete' | 'empty';

export interface OrderTrashTarget {
  id: string;
  orderNumber: string;
  status: OrderStatus;
}

export interface OrderTrashDialogProps {
  action: OrderTrashAction;
  /** Orders the action applies to (unused for `empty`). */
  orders: readonly OrderTrashTarget[];
  /** For `empty`: how many orders are in the trash. */
  trashCount?: number | undefined;
  onClose: () => void;
  /** Called after success with the ids that were handled. */
  onDone?: ((ids: string[]) => void) | undefined;
}

const CONFIRM_WORD = 'DELETE';

const TITLES: Record<OrderTrashAction, string> = {
  trash: 'Move to trash?',
  restore: 'Restore from trash?',
  delete: 'Delete permanently?',
  empty: 'Empty the trash?',
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function summarise(action: OrderTrashAction, result: AdminOrderBulkResult): void {
  const verb = { trash: 'Moved to trash', restore: 'Restored', delete: 'Deleted', empty: '' }[
    action
  ];
  if (result.done.length > 0) {
    toast.success(
      result.done.length === 1
        ? `${verb}: ${result.done[0]?.orderNumber}`
        : `${verb}: ${plural(result.done.length, 'order')}`,
    );
  }
  if (result.skipped.length > 0) {
    toast.warning(`${plural(result.skipped.length, 'order')} skipped`, {
      description: [...new Set(result.skipped.map((s) => s.reason))].join(' · '),
    });
  }
}

/** Confirmation for trash / restore / permanent delete / empty trash. Nothing happens without it. */
export function OrderTrashDialog({
  action,
  orders,
  trashCount,
  onClose,
  onDone,
}: OrderTrashDialogProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const [typed, setTyped] = React.useState('');
  const needsTyping = action === 'delete' || action === 'empty';
  const ids = orders.map((o) => o.id);
  const active = orders.filter((o) => STOCK_HOLDING_STATUSES.has(o.status));

  const mutation = useMutation({
    mutationFn: async (): Promise<string[]> => {
      if (action === 'empty') {
        const { deleted } = await emptyAdminOrderTrash();
        toast.success(`Trash emptied: ${plural(deleted, 'order')} deleted permanently.`);
        return [];
      }
      const run = {
        trash: trashAdminOrders,
        restore: restoreAdminOrders,
        delete: deleteAdminOrdersPermanently,
      }[action];
      const result = await run(ids);
      summarise(action, result);
      return result.done.map((d) => d.id);
    },
    onSuccess: async (doneIds) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminOrderKeys.all }),
        // Trashing active orders returns stock.
        queryClient.invalidateQueries({ queryKey: ['admin', 'products'] }),
      ]);
      onDone?.(doneIds);
      onClose();
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Something went wrong. Try again.'),
  });

  const count = action === 'empty' ? (trashCount ?? 0) : orders.length;
  const confirmDisabled =
    mutation.isPending || (needsTyping && typed.trim() !== CONFIRM_WORD) || count === 0;
  const confirmLabel = {
    trash: `Move ${plural(count, 'order')} to trash`,
    restore: `Restore ${plural(count, 'order')}`,
    delete: `Delete ${plural(count, 'order')} permanently`,
    empty: `Delete ${plural(count, 'order')} permanently`,
  }[action];

  return (
    <Modal
      title={TITLES[action]}
      onClose={onClose}
      locked={mutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            variant={action === 'restore' ? 'save' : 'danger'}
            disabled={confirmDisabled}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {action === 'empty' ? (
          <p className="text-espresso">
            All {plural(count, 'order')} in the trash will be deleted for good, with their items and
            history.
          </p>
        ) : (
          <>
            <p className="text-espresso">
              {action === 'trash'
                ? 'These orders will leave All Orders. You can restore them from Trash.'
                : action === 'restore'
                  ? 'These orders go back to All Orders with their current status.'
                  : 'These orders and their items and history will be deleted for good.'}
            </p>
            <ul className="bg-linen max-h-40 overflow-y-auto rounded-md px-3 py-2 tabular-nums">
              {orders.map((o) => (
                <li key={o.id}>{o.orderNumber}</li>
              ))}
            </ul>
          </>
        )}

        {action === 'trash' && active.length > 0 ? (
          <div
            role="note"
            className="bg-status-warning-bg text-status-warning-ink flex gap-2 rounded-md p-3"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              {active.length === 1
                ? `${orders.length === 1 ? 'This order is' : '1 order is'} still active. It will be cancelled and its items put back in stock.`
                : `${active.length} orders are still active. They will be cancelled and their items put back in stock.`}
            </p>
          </div>
        ) : null}

        {needsTyping ? (
          <div className="space-y-1.5">
            <p className="text-status-danger-ink font-medium">This cannot be undone.</p>
            <Label htmlFor="trash-confirm">
              Type <span className="font-mono font-semibold">{CONFIRM_WORD}</span> to confirm
            </Label>
            <Input
              id="trash-confirm"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="max-w-48 font-mono"
            />
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
