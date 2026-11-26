'use client';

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
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-surface-canvas)] px-4 py-12 text-[var(--color-ink-espresso)]">
      <section
        aria-labelledby="admin-error-heading"
        className="w-full max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] shadow-[var(--shadow-sheet)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] px-5 py-3.5">
          <img
            src="/logo/ruvlora-logo-primary.svg"
            alt="Ruvlora"
            width={126}
            height={27}
            className="h-6 w-auto"
          />
          <span className="rounded-[var(--radius-sm)] border border-[var(--color-status-danger-border)] bg-[var(--color-status-danger-bg)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-status-danger-ink)]">
            ERROR
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <h1
              id="admin-error-heading"
              className="text-lg font-semibold tracking-tight text-[var(--color-ink-espresso)]"
            >
              Operations view interrupted
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-walnut)]">
              This desk view encountered an unexpected issue. Retry loading the panel or return to
              the dashboard overview.
            </p>
          </div>

          {error.digest ? (
            <div className="rounded-[var(--radius-sm)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--color-ink-muted)]">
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
