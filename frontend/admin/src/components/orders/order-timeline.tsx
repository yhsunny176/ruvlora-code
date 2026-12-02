import * as React from 'react';
import { OrderStatusEnum, type AdminOrderDetail } from '@ruvlora/shared';
import { OrderStatusBadge } from '@/components/orders/order-status-badge';
import { ORDER_SOURCE_LABELS, formatOrderDateTime } from '@/lib/order-list-format';

/** Status history, newest first, ending with when the order was placed. */
export function OrderTimeline({
  order,
}: {
  order: Pick<AdminOrderDetail, 'statusHistory' | 'createdAt' | 'source' | 'createdBy'>;
}): React.JSX.Element {
  const placedBy =
    order.source === 'web'
      ? 'Customer on the website'
      : `${order.createdBy?.name ?? 'An admin'} (${ORDER_SOURCE_LABELS[order.source]} order)`;

  return (
    <ol className="space-y-4">
      {order.statusHistory.map((entry) => {
        const to = OrderStatusEnum.safeParse(entry.toStatus);
        return (
          <li key={entry.id} className="border-ledger relative border-l-2 pl-4">
            <div className="flex flex-wrap items-center gap-2">
              {to.success ? (
                <OrderStatusBadge status={to.data} />
              ) : (
                <span className="text-sm">{entry.toStatus}</span>
              )}
              <time className="text-muted text-xs tabular-nums" dateTime={entry.createdAt}>
                {formatOrderDateTime(entry.createdAt)}
              </time>
            </div>
            {entry.note ? (
              <p className="text-espresso mt-1 text-sm whitespace-pre-line">{entry.note}</p>
            ) : null}
            <p className="text-walnut mt-0.5 text-xs">
              by {entry.changedByName ?? (entry.changedByAdminId ? 'a removed admin' : 'System')}
            </p>
          </li>
        );
      })}
      <li className="border-ledger relative border-l-2 pl-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-espresso text-sm font-medium">Order placed</span>
          <time className="text-muted text-xs tabular-nums" dateTime={order.createdAt}>
            {formatOrderDateTime(order.createdAt)}
          </time>
        </div>
        <p className="text-walnut mt-0.5 text-xs">by {placedBy}</p>
      </li>
    </ol>
  );
}
