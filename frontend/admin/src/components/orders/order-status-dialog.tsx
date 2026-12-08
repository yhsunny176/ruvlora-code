'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { orderStatusHoldsStock, type OrderStatus } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import {
  adminOrderKeys,
  bulkUpdateAdminOrderStatus,
  updateAdminOrderStatus,
} from '@/lib/admin-orders-client';
import {
  bulkStatusToast,
  statusChangeOptions,
  validateStatusNote,
} from '@/lib/order-status-change';
import { cn } from '@/lib/utils';

export interface StatusTarget {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  /** Shown in the stock warning when one order is changed. */
  items?:
    ReadonlyArray<{ productName: string; variantLabel: string; quantity: number }> | undefined;
}

export interface OrderStatusDialogProps {
  /** One order (detail page / row) or several (bulk bar). */
  orders: readonly StatusTarget[];
  /** Pre-selected status (e.g. picked from a menu). */
  initialStatus?: OrderStatus | undefined;
  onClose: () => void;
  /** Ids that changed and their new status (e.g. to update a selection). */
  onDone?: ((doneIds: string[], status: OrderStatus) => void) | undefined;
}

const plural = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;

/** Move one or several orders to any other status, with a note for the history. */
export function OrderStatusDialog({
  orders,
  initialStatus,
  onClose,
  onDone,
}: OrderStatusDialogProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const single = orders.length === 1 ? orders[0]! : null;
  const options = React.useMemo(() => statusChangeOptions(single?.status ?? null), [single]);
  const [target, setTarget] = React.useState<OrderStatus | null>(
    options.find((o) => o.status === initialStatus)?.status ?? options[0]?.status ?? null,
  );
  const selected = options.find((o) => o.status === target) ?? null;
  const [note, setNote] = React.useState(selected?.defaultNote ?? '');
  const [touched, setTouched] = React.useState(false);

  const choose = (status: OrderStatus): void => {
    const next = options.find((o) => o.status === status);
    setTarget(status);
    setNote(next?.defaultNote ?? '');
    setTouched(false);
  };

  const noteError = target ? validateStatusNote(target, note) : null;

  // Bulk: how many of the selected orders take or give back stock with this choice.
  const holdsTarget = target ? orderStatusHoldsStock(target) : true;
  const reopening = orders.filter((o) => !orderStatusHoldsStock(o.status) && holdsTarget);
  const restocking = orders.filter(
    (o) => o.status !== target && orderStatusHoldsStock(o.status) && !holdsTarget,
  );

  const refresh = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: adminOrderKeys.all });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  };

  const mutation = useMutation({
    mutationFn: async (input: { status: OrderStatus; note: string | undefined }) => {
      if (single) {
        const result = await updateAdminOrderStatus(single.id, input);
        return { done: [single.id], restocked: result.restockedItemsCount, skipped: [] };
      }
      const result = await bulkUpdateAdminOrderStatus({ ids: orders.map((o) => o.id), ...input });
      return { done: result.done.map((d) => d.id), restocked: 0, skipped: result.skipped };
    },
    onSuccess: async (result, input) => {
      const label = selected?.label ?? input.status;
      if (single) {
        toast.success(
          result.restocked > 0
            ? `Order ${single.orderNumber} is now ${label.toLowerCase()}. Stock restored for ${result.restocked} ${result.restocked === 1 ? 'item' : 'items'}.`
            : selected?.reopens
              ? `Order ${single.orderNumber} is now ${label.toLowerCase()}. Its items were taken from stock again.`
              : `Order ${single.orderNumber} is now ${label.toLowerCase()}.`,
        );
      } else {
        const summary = bulkStatusToast(input.status, result);
        toast[summary.kind](summary.message);
      }
      await refresh();
      onDone?.(result.done, input.status);
      onClose();
    },
    onError: async (error) => {
      // 409 = not enough stock to reopen, or someone changed it meanwhile; the API says which.
      toast.error(error instanceof Error ? error.message : 'Could not change the status.');
      await refresh();
    },
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    setTouched(true);
    if (!target || noteError || mutation.isPending) return;
    mutation.mutate({ status: target, note: note.trim() || undefined });
  };

  const formId = `status-form-${single?.id ?? 'bulk'}`;
  const showRestockWarning = single ? selected?.restocks : restocking.length > 0;
  const showReopenWarning = single ? selected?.reopens : reopening.length > 0;

  return (
    <Modal
      title={single ? 'Change order status' : `Change status of ${plural(orders.length)}`}
      description={
        single ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            {single.orderNumber} is currently <OrderStatusBadge status={single.status} />
          </span>
        ) : (
          'Every selected order moves to the status you pick. Orders that can’t change are skipped and listed afterwards.'
        )
      }
      onClose={onClose}
      locked={mutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant={selected?.reasonRequired ? 'danger' : 'save'}
            disabled={!target || mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : null}
            {selected ? `Mark as ${selected.label}` : 'Change status'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
        <fieldset className="space-y-2">
          <legend className="text-espresso mb-1 text-sm font-medium">New status</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((option) => (
              <label
                key={option.status}
                className={cn(
                  'focus-within:ring-focus-ring flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2',
                  target === option.status
                    ? 'border-espresso bg-linen text-espresso font-medium'
                    : 'border-strong text-walnut hover:border-walnut',
                )}
              >
                <input
                  type="radio"
                  name="status"
                  value={option.status}
                  checked={target === option.status}
                  onChange={() => choose(option.status)}
                  className="accent-btn-blue"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        {showRestockWarning ? (
          <div
            role="note"
            className="bg-status-warning-bg text-status-warning-ink flex gap-2 rounded-md p-3 text-sm"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {single ? (
              <div>
                <p className="font-medium">
                  {target === 'cancelled' ? 'Cancelling' : 'Returning'} puts these items back in
                  stock:
                </p>
                {single.items?.length ? (
                  <ul className="mt-1 list-disc pl-4">
                    {single.items.map((item, index) => (
                      <li key={index}>
                        {item.quantity} × {item.productName} ({item.variantLabel})
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <p>The items of {plural(restocking.length)} go back in stock.</p>
            )}
          </div>
        ) : null}

        {showReopenWarning ? (
          <div
            role="note"
            className="bg-status-info-bg text-status-info-ink flex gap-2 rounded-md p-3 text-sm"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              {single
                ? 'This order was cancelled or returned. Reopening takes its items from stock again; if any item is short, the change is refused.'
                : `${plural(reopening.length)} ${reopening.length === 1 ? 'was' : 'were'} cancelled or returned. Their items are taken from stock again; any order with a short item is skipped.`}
            </p>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor={`${formId}-note`}>
            {selected?.reasonRequired ? 'Reason (required)' : 'Note for the history (optional)'}
          </Label>
          <Textarea
            id={`${formId}-note`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => setTouched(true)}
            maxLength={500}
            rows={3}
            placeholder={
              target === 'cancelled'
                ? 'e.g. Customer did not answer 3 calls'
                : target === 'returned'
                  ? 'e.g. Customer refused at the door'
                  : selected
                    ? `Leave blank to save “Marked as ${selected.label}”`
                    : undefined
            }
            aria-invalid={touched && noteError ? true : undefined}
            aria-describedby={touched && noteError ? `${formId}-note-error` : undefined}
          />
          {touched && noteError ? (
            <p id={`${formId}-note-error`} className="text-status-danger-ink text-xs">
              {noteError}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
