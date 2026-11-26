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
        <label htmlFor={id} className="block text-sm font-medium text-[var(--color-ink-espresso)]">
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
          className={cn(
            'h-10 pr-10',
            error ? 'border-[var(--color-status-danger-border)]' : '',
            className,
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center rounded-r-[var(--radius-md)] text-[var(--color-ink-walnut)] transition-colors duration-150 hover:text-[var(--color-ink-espresso)] focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] focus-visible:outline-none"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {hint ? (
        <p id={hintId} className="text-xs text-[var(--color-ink-muted)]">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-[var(--color-status-danger-ink)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
