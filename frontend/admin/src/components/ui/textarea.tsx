import * as React from 'react';
import { cn } from '@/lib/utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          'border-strong bg-paper text-espresso placeholder:text-muted focus-visible:border-btn-blue focus-visible:ring-focus-ring disabled:bg-linen flex min-h-24 w-full rounded-md border px-3 py-2 text-sm transition-colors duration-150 focus-visible:ring-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
          className,
        )}
        {...props}
      />
    );
  },
);
Textarea.displayName = 'Textarea';
