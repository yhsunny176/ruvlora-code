'use client';

import * as React from 'react';
import { AlertCircle } from 'lucide-react';
import { AuthApiError } from '@/lib/auth-client';

/** Seconds to wait when the API refused for too many attempts; null for any other error. */
export function retryAfterFrom(err: unknown): number | null {
  return err instanceof AuthApiError && err.statusCode === 429 && err.retryAfterSeconds
    ? err.retryAfterSeconds
    : null;
}

export function formatWait(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const remainingSeconds = (until: number) => Math.max(0, Math.ceil((until - Date.now()) / 1000));

/** Inline "too many attempts" message with a live countdown; calls onExpire when it reaches 0. */
export function RateLimitNotice({
  until,
  onExpire,
}: {
  until: number;
  onExpire: () => void;
}): React.JSX.Element | null {
  const [remaining, setRemaining] = React.useState(() => remainingSeconds(until));
  // Screen readers get the wait once; the ticking clock is hidden so it isn't re-announced every second.
  const [spokenMinutes] = React.useState(() => Math.max(1, Math.ceil(remaining / 60)));

  React.useEffect(() => {
    const id = window.setInterval(() => setRemaining(remainingSeconds(until)), 1000);
    return () => window.clearInterval(id);
  }, [until]);

  React.useEffect(() => {
    if (remaining === 0) onExpire();
  }, [remaining, onExpire]);

  if (remaining === 0) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-[4px] border border-[#e2b4b4] bg-[#fdf4f4] px-3.5 py-3 text-sm text-[#9b2c2c]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        Too many attempts. Please wait before trying again.{' '}
        <span aria-hidden="true">
          Try again in <span className="font-medium tabular-nums">{formatWait(remaining)}</span>.
        </span>
        <span className="sr-only">
          You can try again in about {spokenMinutes} {spokenMinutes === 1 ? 'minute' : 'minutes'}.
        </span>
      </p>
    </div>
  );
}
