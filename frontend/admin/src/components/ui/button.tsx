import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
  {
    variants: {
      variant: {
        primary: 'bg-btn-blue text-white border border-btn-blue hover:bg-btn-blue-hover',
        save: 'bg-btn-purple text-white border border-btn-purple hover:bg-btn-purple-hover',
        espresso: 'bg-sidebar text-white border border-sidebar hover:bg-sidebar-surface',
        outline: 'bg-paper text-walnut border border-strong hover:bg-btn-gray hover:text-espresso',
        secondary: 'bg-btn-gray text-espresso border border-ledger hover:bg-btn-gray-hover',
        warning: 'bg-btn-yellow text-espresso border border-btn-yellow hover:bg-btn-yellow-hover',
        danger: 'bg-btn-red text-white border border-btn-red hover:bg-btn-red-hover',
        ghost: 'bg-transparent text-walnut hover:bg-btn-gray hover:text-espresso',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-sm',
        lg: 'h-10 px-5 text-sm',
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
