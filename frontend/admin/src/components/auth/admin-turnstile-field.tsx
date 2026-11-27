'use client';

import * as React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'timeout-callback'?: () => void;
          'error-callback'?: (errorCode?: string) => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-script';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let turnstileScriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.turnstile) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Turnstile script failed to load')),
        {
          once: true,
        },
      );
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      turnstileScriptPromise = null;
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

export interface AdminTurnstileFieldProps {
  onTokenChange?: ((token: string | undefined) => void) | undefined;
  resetKey?: number | undefined;
  error?: string | undefined;
}

/**
 * Cloudflare Turnstile security widget for Operations Desk auth forms.
 * Loads Cloudflare's explicit-render widget when NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured,
 * and falls back to a non-blocking readiness notice in unconfigured local/test environments.
 */
export function AdminTurnstileField({
  onTokenChange,
  resetKey = 0,
  error,
}: AdminTurnstileFieldProps): React.JSX.Element {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined;
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const widgetIdRef = React.useRef<string | null>(null);
  const onTokenChangeRef = React.useRef(onTokenChange);
  const [widgetError, setWidgetError] = React.useState<string | null>(null);

  React.useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  React.useEffect(() => {
    if (!siteKey) {
      onTokenChangeRef.current?.(undefined);
      return;
    }

    let cancelled = false;

    void loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) {
          return;
        }
        if (widgetIdRef.current) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
        setWidgetError(null);
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          size: 'flexible',
          callback: (token: string) => {
            setWidgetError(null);
            onTokenChangeRef.current?.(token);
          },
          'expired-callback': () => {
            onTokenChangeRef.current?.(undefined);
          },
          'timeout-callback': () => {
            onTokenChangeRef.current?.(undefined);
          },
          'error-callback': (errorCode?: string) => {
            onTokenChangeRef.current?.(undefined);
            setWidgetError(
              errorCode === '110200'
                ? 'Turnstile domain not authorized. Add localhost in Cloudflare Turnstile Hostname Management.'
                : 'Security check could not complete. Please refresh and try again.',
            );
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          onTokenChangeRef.current?.(undefined);
          setWidgetError('Unable to load Cloudflare Turnstile security check.');
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  React.useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current && window.turnstile) {
      onTokenChangeRef.current?.(undefined);
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  if (!siteKey) {
    return (
      <div className="space-y-1.5">
        <div
          data-turnstile-slot="true"
          data-turnstile-configured="false"
          className="flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] px-3.5 py-2.5 text-xs text-[var(--color-ink-walnut)]"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[var(--color-accent-amber)]"
              aria-hidden="true"
            />
            <span>Bot protection active (Cloudflare Turnstile ready)</span>
          </span>
          <Badge variant="code" className="shrink-0">
            READY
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

  const displayError = error ?? widgetError;

  return (
    <div className="space-y-1.5">
      <div
        data-turnstile-slot="true"
        data-turnstile-configured="true"
        className="min-h-[65px] w-full overflow-hidden rounded-[var(--radius-md)]"
      >
        <div ref={containerRef} className="w-full" />
      </div>
      {displayError ? (
        <p role="alert" className="text-xs text-[var(--color-status-danger-ink)]">
          {displayError}
        </p>
      ) : null}
    </div>
  );
}
