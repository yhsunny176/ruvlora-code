import type * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function AdminNotFound(): React.JSX.Element {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-surface-canvas)] px-4 py-12 text-[var(--color-ink-espresso)]">
      <section
        aria-labelledby="admin-not-found-heading"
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
          <span className="rounded-[var(--radius-sm)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--color-ink-espresso)]">
            404
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <h1
              id="admin-not-found-heading"
              className="text-lg font-semibold tracking-tight text-[var(--color-ink-espresso)]"
            >
              View not found
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-walnut)]">
              The requested operations view does not exist or has moved. Return to the COD
              Operations Desk dashboard.
            </p>
          </div>

          <div className="pt-2">
            <Link href="/">
              <Button variant="primary" size="md">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
