import * as React from 'react';
import type { AdminFraudCheck } from '@ruvlora/shared';
import { fraudBadge } from '@/lib/admin-fraud-check-client';
import { cn } from '@/lib/utils';

/** Courier-history risk chip for order lists; nothing when there is no check or it is off. */
export function FraudCheckBadge({
  check,
  className,
}: {
  check: AdminFraudCheck | null | undefined;
  className?: string | undefined;
}): React.JSX.Element | null {
  const badge = check ? fraudBadge(check) : null;
  if (!badge) return null;
  return (
    <span
      title="Courier delivery history"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        badge.chip,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', badge.dot)} aria-hidden="true" />
      <span className="sr-only">Courier risk: </span>
      {badge.label}
    </span>
  );
}
