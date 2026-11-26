'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

const TOTP_LENGTH = 6;

/**
 * Strips non-digit characters and returns a fixed 6-element digit array.
 */
export function parseTotpDigits(raw: string): string[] {
  const digits = raw.replace(/\D/g, '').slice(0, TOTP_LENGTH).split('');
  return Array.from({ length: TOTP_LENGTH }, (_, index) => digits[index] ?? '');
}

/**
 * Applies pasted TOTP input into the 6-digit slots and computes the next focused box.
 * Full 6+ digit pastes always populate from index 0; shorter pastes fill from startIndex.
 */
export function applyTotpPaste(
  current: string[],
  pasted: string,
  startIndex = 0,
): { digits: string[]; nextFocusIndex: number } {
  const cleanDigits = pasted.replace(/\D/g, '').slice(0, TOTP_LENGTH);
  const next = Array.from({ length: TOTP_LENGTH }, (_, idx) => current[idx] ?? '');

  if (!cleanDigits) {
    const safeStart = Math.max(0, Math.min(TOTP_LENGTH - 1, startIndex));
    return { digits: next, nextFocusIndex: safeStart };
  }

  const origin =
    cleanDigits.length >= TOTP_LENGTH ? 0 : Math.max(0, Math.min(TOTP_LENGTH - 1, startIndex));

  for (let i = 0; i < cleanDigits.length && origin + i < TOTP_LENGTH; i += 1) {
    next[origin + i] = cleanDigits[i] ?? '';
  }

  const nextFocusIndex = Math.max(0, Math.min(TOTP_LENGTH - 1, origin + cleanDigits.length));
  return { digits: next, nextFocusIndex };
}

export interface TotpInputProps {
  value: string;
  onChange: (nextCode: string) => void;
  error?: string | undefined;
  disabled?: boolean | undefined;
  idPrefix?: string | undefined;
}

/**
 * 6-digit auto-advancing TOTP verification input with backspace and paste support.
 */
export function TotpInput({
  value,
  onChange,
  error,
  disabled = false,
  idPrefix = 'totp-digit',
}: TotpInputProps): React.JSX.Element {
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const digits = React.useMemo(() => parseTotpDigits(value), [value]);
  const errorId = error ? `${idPrefix}-error` : undefined;

  const focusBox = (index: number): void => {
    const clamped = Math.max(0, Math.min(TOTP_LENGTH - 1, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const commitDigits = (nextDigits: string[]): void => {
    onChange(nextDigits.join(''));
  };

  const handleChange = (index: number, rawInput: string): void => {
    const cleaned = rawInput.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const { digits: updated, nextFocusIndex } = applyTotpPaste(digits, cleaned, index);
      commitDigits(updated);
      focusBox(nextFocusIndex);
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    commitDigits(next);

    if (cleaned && index < TOTP_LENGTH - 1) {
      focusBox(index + 1);
    }
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const next = [...digits];
      if (next[index]) {
        next[index] = '';
        commitDigits(next);
        return;
      }
      if (index > 0) {
        next[index - 1] = '';
        commitDigits(next);
        focusBox(index - 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focusBox(index - 1);
      return;
    }

    if (event.key === 'ArrowRight' && index < TOTP_LENGTH - 1) {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (index: number, event: React.ClipboardEvent<HTMLInputElement>): void => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text');
    const { digits: updated, nextFocusIndex } = applyTotpPaste(digits, pasted, index);
    commitDigits(updated);
    focusBox(nextFocusIndex);
  };

  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="6-digit authenticator verification code"
        className="flex items-center justify-between gap-1.5 sm:gap-2"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            id={`${idPrefix}-${index + 1}`}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${index + 1} of 6`}
            aria-invalid={Boolean(error)}
            aria-describedby={errorId}
            disabled={disabled}
            value={digit}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
            className={cn(
              'h-11 w-10 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] text-center font-mono text-lg font-semibold text-[var(--color-ink-espresso)] tabular-nums transition-colors duration-150 focus-visible:border-[var(--color-accent-amber)] focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-[var(--color-surface-linen)] disabled:opacity-60 sm:h-12 sm:w-11',
              error ? 'border-[var(--color-status-danger-border)]' : '',
            )}
          />
        ))}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-[var(--color-status-danger-ink)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
