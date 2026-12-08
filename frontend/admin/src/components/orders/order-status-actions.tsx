'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ChevronDown, CircleDot } from 'lucide-react';
import { OrderStatusEnum, orderStatusHoldsStock, type OrderStatus } from '@ruvlora/shared';
import { OrderRowMenu, type OrderMenuItem } from '@/components/orders/order-row-menu';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { OrderStatusDialog, type StatusTarget } from '@/components/orders/order-status-dialog';
import {
  adminOrderKeys,
  bulkUpdateAdminOrderStatus,
  updateAdminOrderStatus,
} from '@/lib/admin-orders-client';
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from '@/lib/order-list-format';
import { bulkStatusToast } from '@/lib/order-status-change';

const NEEDS_REASON: ReadonlySet<OrderStatus> = new Set(['cancelled', 'returned']);

/** Menu entries for every status; `current` is ticked and disabled. */
function statusMenuItems(
  current: OrderStatus | null,
  onPick: (status: OrderStatus) => void,
): OrderMenuItem[] {
  return OrderStatusEnum.options.map((status) => ({
    label: NEEDS_REASON.has(status)
      ? `${ORDER_STATUS_LABELS[status]}…`
      : ORDER_STATUS_LABELS[status],
    icon: CircleDot,
    dotClassName: ORDER_STATUS_TONES[status].dot,
    current: status === current,
    danger: NEEDS_REASON.has(status),
    onSelect: () => onPick(status),
  }));
}

/** The row's status chip; click it to move the order to any other status. */
export function OrderStatusMenu({
  order,
  onPick,
  disabled,
}: {
  order: StatusTarget;
  onPick: (orders: readonly StatusTarget[], status: OrderStatus) => void;
  disabled?: boolean | undefined;
}): React.JSX.Element {
  if (disabled) return <OrderStatusBadge status={order.status} />;
  return (
    <OrderRowMenu
      label={`Change status of ${order.orderNumber} (now ${ORDER_STATUS_LABELS[order.status]})`}
      heading="Mark as"
      align="left"
      items={statusMenuItems(order.status, (status) => onPick([order], status))}
      triggerClassName="focus-visible:ring-focus-ring group inline-flex cursor-pointer items-center gap-0.5 rounded-sm focus-visible:ring-2 focus-visible:outline-none"
      trigger={
        <>
          <OrderStatusBadge status={order.status} className="group-hover:brightness-95" />
          <ChevronDown
            className="text-muted group-hover:text-espresso h-3.5 w-3.5"
            aria-hidden="true"
          />
        </>
      }
    />
  );
}

/** "Mark as" menu for the bulk bar (opens upwards). */
export function BulkStatusMenu({
  onPick,
  className,
}: {
  onPick: (status: OrderStatus) => void;
  className: string;
}): React.JSX.Element {
  return (
    <OrderRowMenu
      label="Mark selected orders as"
      heading="Mark selected as"
      side="top"
      align="left"
      items={statusMenuItems(null, onPick)}
      triggerClassName={className}
      trigger={
        <>
          <CircleDot className="h-4 w-4" aria-hidden="true" />
          Mark as
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </>
      }
    />
  );
}

/**
 * Status changes from the orders table. Routine statuses apply at once (the API writes
 * "Marked as …" in the history); Cancel/Return open the dialog to ask for a reason.
 */
export function useOrderStatusChanger(options?: {
  onDone?: ((doneIds: string[], status: OrderStatus) => void) | undefined;
}) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = React.useState<{
    orders: readonly StatusTarget[];
    status: OrderStatus;
  } | null>(null);

  const refresh = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: adminOrderKeys.all });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  };

  const mutation = useMutation({
    mutationFn: async ({
      orders,
      status,
    }: {
      orders: readonly StatusTarget[];
      status: OrderStatus;
    }) => {
      if (orders.length === 1) {
        const order = orders[0]!;
        await updateAdminOrderStatus(order.id, { status });
        return { done: [order.id], skipped: [] as Array<{ reason: string }> };
      }
      const result = await bulkUpdateAdminOrderStatus({ ids: orders.map((o) => o.id), status });
      return { done: result.done.map((d) => d.id), skipped: result.skipped };
    },
    onSuccess: async (result, { orders, status }) => {
      if (orders.length === 1) {
        const order = orders[0]!;
        const reopened = !orderStatusHoldsStock(order.status) && orderStatusHoldsStock(status);
        toast.success(
          `${order.orderNumber} marked as ${ORDER_STATUS_LABELS[status]}.${reopened ? ' Its items were taken from stock again.' : ''}`,
        );
      } else {
        const summary = bulkStatusToast(status, result);
        toast[summary.kind](summary.message);
      }
      await refresh();
      options?.onDone?.(result.done, status);
    },
    onError: async (error) => {
      toast.error(error instanceof Error ? error.message : 'Could not change the status.');
      await refresh();
    },
  });

  const request = React.useCallback(
    (orders: readonly StatusTarget[], status: OrderStatus): void => {
      const toChange = orders.filter((o) => o.status !== status);
      if (toChange.length === 0) {
        toast.info(
          `${orders.length === 1 ? 'This order is' : 'These orders are'} already ${ORDER_STATUS_LABELS[status]}.`,
        );
        return;
      }
      if (NEEDS_REASON.has(status)) {
        setDialog({ orders: toChange, status });
        return;
      }
      mutation.mutate({ orders: toChange, status });
    },
    [mutation],
  );

  const element = dialog ? (
    <OrderStatusDialog
      orders={dialog.orders}
      initialStatus={dialog.status}
      onClose={() => setDialog(null)}
      onDone={options?.onDone}
    />
  ) : null;

  return { request, element, pending: mutation.isPending };
}
