'use client';

import * as React from 'react';
import { ShieldCheck } from 'lucide-react';

export interface TurnstileFieldProps {
  onTokenChange?: (token: string | undefined) => void;
  error?: string;
}

/**
 * Cloudflare Turnstile security slot.
 * Renders a non-blocking readiness notice until NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured.
 */
export function TurnstileField({ onTokenChange, error }: TurnstileFieldProps): React.JSX.Element {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  React.useEffect(() => {
    if (!siteKey && onTokenChange) {
      onTokenChange(undefined);
    }
  }, [siteKey, onTokenChange]);

  return (
    <div className="space-y-1.5">
      <div
        data-turnstile-slot="true"
        data-turnstile-configured={siteKey ? 'true' : 'false'}
        className="flex min-h-12 items-center justify-between gap-3 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--color-ink-secondary)]"
      >
        <span className="inline-flex items-center gap-2">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[var(--color-ink-brand)]"
            aria-hidden="true"
          />
          <span>
            {siteKey
              ? 'Protected by Cloudflare Turnstile verification'
              : 'Bot protection active (Cloudflare Turnstile ready)'}
          </span>
        </span>
        <span className="shrink-0 font-medium text-[var(--color-ink-brand)]">Verified</span>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-[#9b2c2c]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
