import * as React from 'react';
import type { OrderStatus } from '@ruvlora/shared';
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES } from '@/lib/order-list-format';
import { cn } from '@/lib/utils';

/** Status chip with a dot: colour plus text, so it never relies on colour alone. */
export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string | undefined;
}): React.JSX.Element {
  const tone = ORDER_STATUS_TONES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tone.chip,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} aria-hidden="true" />
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
