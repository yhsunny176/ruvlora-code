import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface-canvas)] disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--color-accent-amber)] text-[var(--color-surface-paper)] border border-[var(--color-accent-amber-deep)] hover:bg-[var(--color-accent-amber-deep)] active:translate-y-[0.5px]',
        espresso:
          'bg-[var(--color-ink-espresso)] text-[var(--color-surface-paper)] border border-[var(--color-ink-espresso)] hover:bg-[var(--color-ink-walnut)]',
        outline:
          'bg-[var(--color-surface-paper)] text-[var(--color-ink-espresso)] border border-[var(--color-border-strong)] hover:bg-[var(--color-surface-linen)]',
        ghost:
          'bg-transparent text-[var(--color-ink-walnut)] hover:bg-[var(--color-surface-linen)] hover:text-[var(--color-ink-espresso)]',
        danger:
          'bg-[var(--color-status-danger-bg)] text-[var(--color-status-danger-ink)] border border-[var(--color-status-danger-border)] hover:bg-[#f5d5d2]',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-3.5 text-sm',
        lg: 'h-10 px-4 text-sm',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
