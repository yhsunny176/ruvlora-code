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
 * Compact, borderless inline password complexity meter with explicit text criteria.
 */
export function PasswordStrengthMeter({
  password,
  minLength = 8,
}: PasswordStrengthMeterProps): React.JSX.Element {
  const { score, label, checks } = evaluatePasswordStrength(password, minLength);

  return (
    <div className="space-y-1.5">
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
              'h-1 rounded-[2px] transition-colors duration-150',
              password && score >= segment
                ? BAR_COLORS[score]
                : 'bg-[var(--color-border-hairline)]',
            )}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[var(--color-ink-secondary)]">
        <span>
          Password strength:{' '}
          <strong className="font-medium text-[var(--color-ink-brand)]">
            {password ? label : 'Enter a password'}
          </strong>
        </span>

        <ul className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <li className="inline-flex items-center gap-1">
            <Check
              className={cn(
                'h-3 w-3 shrink-0',
                checks.minLength ? 'text-[#1e5631]' : 'text-[var(--color-ink-placeholder)]',
              )}
              aria-hidden="true"
            />
            <span>{minLength}+ chars</span>
          </li>
          <li className="inline-flex items-center gap-1">
            <Check
              className={cn(
                'h-3 w-3 shrink-0',
                checks.hasLetter ? 'text-[#1e5631]' : 'text-[var(--color-ink-placeholder)]',
              )}
              aria-hidden="true"
            />
            <span>A–Z</span>
          </li>
          <li className="inline-flex items-center gap-1">
            <Check
              className={cn(
                'h-3 w-3 shrink-0',
                checks.hasNumber ? 'text-[#1e5631]' : 'text-[var(--color-ink-placeholder)]',
              )}
              aria-hidden="true"
            />
            <span>0–9</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
