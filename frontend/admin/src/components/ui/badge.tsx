import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium leading-tight tabular-nums',
  {
    variants: {
      variant: {
        pending: 'bg-status-warning-bg text-status-warning-ink border-status-warning-border',
        confirmed: 'bg-status-success-bg text-status-success-ink border-status-success-border',
        shipped: 'bg-status-info-bg text-status-info-ink border-status-info-border',
        danger: 'bg-status-danger-bg text-status-danger-ink border-status-danger-border',
        neutral: 'bg-linen text-walnut border-ledger',
        code: 'bg-linen text-espresso border-ledger font-mono text-[11px]',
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
