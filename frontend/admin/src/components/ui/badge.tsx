import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-medium leading-tight tabular-nums',
  {
    variants: {
      variant: {
        pending:
          'bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-ink)] border-[var(--color-status-warning-border)]',
        confirmed:
          'bg-[var(--color-status-success-bg)] text-[var(--color-status-success-ink)] border-[var(--color-status-success-border)]',
        shipped:
          'bg-[var(--color-status-info-bg)] text-[var(--color-status-info-ink)] border-[var(--color-status-info-border)]',
        danger:
          'bg-[var(--color-status-danger-bg)] text-[var(--color-status-danger-ink)] border-[var(--color-status-danger-border)]',
        neutral:
          'bg-[var(--color-surface-linen)] text-[var(--color-ink-walnut)] border-[var(--color-border-ledger)]',
        code: 'bg-[var(--color-surface-linen)] text-[var(--color-ink-espresso)] border-[var(--color-border-ledger)] font-mono text-[11px]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps): React.JSX.Element {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
