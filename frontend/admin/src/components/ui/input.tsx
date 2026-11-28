import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          'border-strong bg-paper text-espresso placeholder:text-muted focus-visible:border-btn-blue focus-visible:ring-focus-ring disabled:bg-linen flex h-10 w-full rounded-md border px-3 py-2 text-sm transition-colors duration-150 focus-visible:ring-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';
