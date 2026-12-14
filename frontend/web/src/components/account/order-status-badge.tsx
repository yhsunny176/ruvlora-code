import type * as React from 'react';
import { cn } from '@/lib/utils';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Awaiting confirmation',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export function orderStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

/** Text + colour, so the status never depends on colour alone. */
export function OrderStatusBadge({ status }: { status: string }): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[4px] border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        status === 'cancelled' || status === 'returned'
          ? 'border-badge-discount/30 text-badge-discount bg-white'
          : status === 'delivered' || status === 'confirmed'
            ? 'border-status-confirmed/30 text-status-confirmed bg-white'
            : 'border-hairline bg-surface-subtle text-brand',
      )}
    >
      {orderStatusLabel(status)}
    </span>
  );
}

export function formatBdt(amount: number): string {
  return `৳ ${amount.toLocaleString('en-US')}`;
}
