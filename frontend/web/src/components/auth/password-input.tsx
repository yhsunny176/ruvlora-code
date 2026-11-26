'use client';

import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PasswordInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  labelRight?: React.ReactNode | undefined;
}

/**
 * Accessible password field with a 44px visibility toggle button.
 */
export function PasswordInput({
  id,
  label,
  error,
  hint,
  labelRight,
  className,
  ...props
}: PasswordInputProps): React.JSX.Element {
  const [visible, setVisible] = React.useState(false);
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-[var(--color-ink-brand)]">
          {label}
        </label>
        {labelRight}
      </div>

      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className={cn(
            'h-11 w-full rounded-[4px] border bg-[var(--color-surface-background)] pr-12 pl-3.5 text-sm text-[var(--color-ink-primary)] transition-colors duration-150 placeholder:text-[var(--color-ink-placeholder)] focus:bg-[var(--color-surface-elevated)] focus:outline-none',
            error
              ? 'border-[#9b2c2c] focus:border-[#9b2c2c]'
              : 'border-[var(--color-border-input)] focus:border-[var(--color-border-focus)]',
            className,
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute top-0 right-0 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-r-[4px] text-[var(--color-ink-muted)] transition-colors duration-150 hover:text-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-border-focus)]"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {hint ? (
        <p id={hintId} className="text-xs text-[var(--color-ink-secondary)]">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-[#9b2c2c]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
