import * as React from 'react';
import { cn } from '@/lib/utils';

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean | undefined;
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, children, required, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn('text-espresso block text-sm font-medium', className)}
        {...props}
      >
        {children}
        {required ? (
          <span className="text-status-danger-ink ml-0.5" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
    );
  },
);
Label.displayName = 'Label';
