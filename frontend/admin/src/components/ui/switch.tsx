'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SwitchProps {
  id?: string | undefined;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean | undefined;
  label?: string | undefined;
  /** Accessible name when there is no visible label. */
  ariaLabel?: string | undefined;
  description?: string | undefined;
  className?: string | undefined;
}

export function Switch({
  id,
  checked,
  onCheckedChange,
  disabled,
  label,
  ariaLabel,
  description,
  className,
}: SwitchProps): React.JSX.Element {
  const generatedId = React.useId();
  const controlId = id ?? generatedId;

  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      {(label || description) && (
        <label htmlFor={controlId} className="cursor-pointer select-none">
          {label ? <span className="text-espresso block text-sm font-medium">{label}</span> : null}
          {description ? (
            <span className="text-muted mt-0.5 block text-xs leading-snug">{description}</span>
          ) : null}
        </label>
      )}
      <button
        id={controlId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ? undefined : ariaLabel}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'focus-visible:ring-focus-ring focus-visible:ring-offset-canvas relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'border-amber-deep bg-amber' : 'border-strong bg-linen',
        )}
      >
        <span
          className={cn(
            'bg-elevated pointer-events-none inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-150',
            checked ? 'translate-x-5.5' : 'translate-x-1',
          )}
        />
      </button>
    </div>
  );
}
