import type * as React from 'react';
import { evaluatePasswordStrength } from '@ruvlora/shared';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PasswordStrengthMeterProps {
  password: string;
  minLength?: number;
}

const BAR_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-[var(--color-border-hairline)]',
  1: 'bg-[#9b2c2c]',
  2: 'bg-[#b7791f]',
  3: 'bg-[#744210]',
  4: 'bg-[#1e5631]',
};

/**
 * Simple accessible password complexity meter with explicit text criteria.
 */
export function PasswordStrengthMeter({
  password,
  minLength = 8,
}: PasswordStrengthMeterProps): React.JSX.Element {
  const { score, label, checks } = evaluatePasswordStrength(password, minLength);

  return (
    <div className="space-y-2 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--color-ink-secondary)]">Password strength</span>
        <span className="font-medium text-[var(--color-ink-brand)]">
          {password ? label : 'Enter a password'}
        </span>
      </div>

      <div
        className="grid grid-cols-4 gap-1.5"
        role="progressbar"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={score}
      >
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={cn(
              'h-1.5 rounded-[2px] transition-colors duration-150',
              password && score >= segment
                ? BAR_COLORS[score]
                : 'bg-[var(--color-border-hairline)]',
            )}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-1 text-xs text-[var(--color-ink-secondary)] sm:grid-cols-3">
        <li className="flex items-center gap-1.5">
          <Check
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              checks.minLength ? 'text-[#1e5631]' : 'text-[var(--color-ink-placeholder)]',
            )}
            aria-hidden="true"
          />
          <span>{minLength}+ chars</span>
        </li>
        <li className="flex items-center gap-1.5">
          <Check
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              checks.hasLetter ? 'text-[#1e5631]' : 'text-[var(--color-ink-placeholder)]',
            )}
            aria-hidden="true"
          />
          <span>Letter (A–Z)</span>
        </li>
        <li className="flex items-center gap-1.5">
          <Check
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              checks.hasNumber ? 'text-[#1e5631]' : 'text-[var(--color-ink-placeholder)]',
            )}
            aria-hidden="true"
          />
          <span>Number (0–9)</span>
        </li>
      </ul>
    </div>
  );
}
