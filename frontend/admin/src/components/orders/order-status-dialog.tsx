'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { AdminOrderDetail, OrderStatus } from '@ruvlora/shared';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { adminOrderKeys, updateAdminOrderStatus } from '@/lib/admin-orders-client';
import { statusChangeOptions, validateStatusNote } from '@/lib/order-status-change';
import { ApiError } from '@/lib/query-client';
import { cn } from '@/lib/utils';

export interface OrderStatusDialogProps {
  order: Pick<AdminOrderDetail, 'id' | 'orderNumber' | 'status' | 'items'>;
  onClose: () => void;
}

/** Move an order to one of its valid next statuses, with a note for the history. */
export function OrderStatusDialog({ order, onClose }: OrderStatusDialogProps): React.JSX.Element {
  const queryClient = useQueryClient();
  const options = React.useMemo(() => statusChangeOptions(order.status), [order.status]);
  const [target, setTarget] = React.useState<OrderStatus | null>(options[0]?.status ?? null);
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

  const mutation = useMutation({
    mutationFn: (input: { status: OrderStatus; note: string }) =>
      updateAdminOrderStatus(order.id, input),
    onSuccess: async (result) => {
      toast.success(
        result.restockedItemsCount > 0
          ? `Order ${order.orderNumber} is now ${selected?.label.toLowerCase()}. Stock restored for ${result.restockedItemsCount} ${result.restockedItemsCount === 1 ? 'item' : 'items'}.`
          : `Order ${order.orderNumber} is now ${selected?.label.toLowerCase()}.`,
      );
      await queryClient.invalidateQueries({ queryKey: adminOrderKeys.all });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      onClose();
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.status === 409) {
        toast.error('This order was changed by someone else. Showing its latest status.');
        await queryClient.invalidateQueries({ queryKey: adminOrderKeys.all });
        onClose();
        return;
      }
      toast.error(error instanceof Error ? error.message : 'Could not change the status.');
    },
  });

  const submit = (event: React.FormEvent): void => {
    event.preventDefault();
    setTouched(true);
    if (!target || noteError || mutation.isPending) return;
    mutation.mutate({ status: target, note: note.trim() });
  };

  const formId = `status-form-${order.id}`;

  return (
    <Modal
      title="Change order status"
      description={
        <span className="inline-flex flex-wrap items-center gap-2">
          {order.orderNumber} is currently <OrderStatusBadge status={order.status} />
        </span>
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
            variant={selected?.restocks ? 'danger' : 'save'}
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
      {options.length === 0 ? (
        <p className="text-walnut text-sm">
          This order is {order.status}. It is final and cannot be changed.
        </p>
      ) : (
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

          {selected?.restocks ? (
            <div
              role="note"
              className="bg-status-warning-bg text-status-warning-ink flex gap-2 rounded-md p-3 text-sm"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">
                  {selected.status === 'cancelled' ? 'Cancelling' : 'Returning'} puts these items
                  back in stock:
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity} × {item.productName} ({item.variantLabel})
                    </li>
                  ))}
                </ul>
                <p className="mt-1">This cannot be undone.</p>
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor={`${formId}-note`}>
              {selected?.reasonRequired ? 'Reason (required)' : 'Note for the history'}
            </Label>
            <Textarea
              id={`${formId}-note`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => setTouched(true)}
              maxLength={500}
              rows={3}
              placeholder={
                selected?.status === 'cancelled'
                  ? 'e.g. Customer did not answer 3 calls'
                  : selected?.status === 'returned'
                    ? 'e.g. Customer refused at the door'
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
      )}
    </Modal>
  );
}
