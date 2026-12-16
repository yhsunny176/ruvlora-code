'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import type * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  // Server errors (with a digest) are already sent by onRequestError in instrumentation.ts.
  useEffect(() => {
    if (!error.digest) Sentry.captureException(error);
  }, [error]);

  return (
    <main className="bg-canvas text-espresso flex min-h-screen items-center justify-center px-4 py-12">
      <section
        aria-labelledby="admin-error-heading"
        className="border-strong bg-paper shadow-sheet w-full max-w-md overflow-hidden rounded-lg border"
      >
        <div className="border-ledger bg-linen flex items-center justify-between border-b px-5 py-3.5">
          <img
            src="/logo/ruvlora-logo-primary.svg"
            alt="Ruvlora"
            width={126}
            height={27}
            className="h-6 w-auto"
          />
          <span className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-sm border px-2 py-0.5 font-mono text-xs font-semibold">
            ERROR
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <h1
              id="admin-error-heading"
              className="text-espresso text-lg font-semibold tracking-tight"
            >
              Operations view interrupted
            </h1>
            <p className="text-walnut mt-1.5 text-sm leading-relaxed">
              This desk view encountered an unexpected issue. Retry loading the panel or return to
              the dashboard overview.
            </p>
          </div>

          {error.digest ? (
            <div className="border-ledger bg-canvas text-muted rounded-sm border px-3 py-2 font-mono text-xs">
              Ref: {error.digest}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <Button variant="primary" size="md" onClick={() => reset()}>
              Retry view
            </Button>
            <Link href="/">
              <Button variant="outline" size="md">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
