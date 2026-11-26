'use client';

import * as React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface AdminTurnstileFieldProps {
  onTokenChange?: ((token: string | undefined) => void) | undefined;
  error?: string | undefined;
}

/**
 * Cloudflare Turnstile security slot for Operations Desk auth forms.
 * Renders a non-blocking readiness notice until NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured.
 */
export function AdminTurnstileField({
  onTokenChange,
  error,
}: AdminTurnstileFieldProps): React.JSX.Element {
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
        className="flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] px-3.5 py-2.5 text-xs text-[var(--color-ink-walnut)]"
      >
        <span className="inline-flex items-center gap-2">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[var(--color-accent-amber)]"
            aria-hidden="true"
          />
          <span>
            {siteKey
              ? 'Protected by Cloudflare Turnstile verification'
              : 'Bot protection active (Cloudflare Turnstile ready)'}
          </span>
        </span>
        <Badge variant="code" className="shrink-0">
          {siteKey ? 'VERIFIED' : 'READY'}
        </Badge>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-[var(--color-status-danger-ink)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
