import type * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function AdminNotFound(): React.JSX.Element {
  return (
    <main className="bg-canvas text-espresso flex min-h-screen items-center justify-center px-4 py-12">
      <section
        aria-labelledby="admin-not-found-heading"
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
          <span className="border-strong bg-paper text-espresso rounded-sm border px-2 py-0.5 font-mono text-xs font-semibold">
            404
          </span>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <h1
              id="admin-not-found-heading"
              className="text-espresso text-lg font-semibold tracking-tight"
            >
              View not found
            </h1>
            <p className="text-walnut mt-1.5 text-sm leading-relaxed">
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
