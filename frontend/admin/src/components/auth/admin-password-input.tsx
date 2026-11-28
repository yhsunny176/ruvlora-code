'use client';

import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface AdminPasswordInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  labelRight?: React.ReactNode;
}

/**
 * Apothecary-styled password field with accessible visibility toggle.
 */
export function AdminPasswordInput({
  id,
  label,
  error,
  hint,
  labelRight,
  className,
  ...props
}: AdminPasswordInputProps): React.JSX.Element {
  const [visible, setVisible] = React.useState(false);
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-espresso block text-sm font-medium">
          {label}
        </label>
        {labelRight}
      </div>

      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn('h-10 pr-10', error ? 'border-status-danger-border' : '', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="text-walnut hover:text-espresso focus-visible:ring-focus-ring absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center rounded-r-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {hint ? (
        <p id={hintId} className="text-muted text-xs">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-status-danger-ink text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}
