'use client';

import type * as React from 'react';
import './globals.css';

export default function StorefrontGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#fdfdfd] bg-[var(--color-surface-background)] px-6 py-16 font-sans text-[#343430] text-[var(--color-ink-primary)] antialiased">
        <main className="w-full max-w-lg border border-[#eeede9] border-[var(--color-border-hairline)] bg-[#ffffff] bg-[var(--color-surface-elevated)] px-8 py-12 text-center">
          <div className="mb-8 flex justify-center">
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={148}
              height={32}
              className="h-7 w-auto"
            />
          </div>

          <p className="text-xs font-medium tracking-[0.18em] text-[#ce9933] text-[var(--color-accent-gold)] uppercase">
            Service Notice
          </p>

          <h1 className="mt-3 font-serif text-3xl font-normal tracking-tight text-[#26150e] text-[var(--color-ink-brand)] sm:text-4xl">
            Something went wrong
          </h1>

          <p className="mt-4 text-sm leading-relaxed text-[#6e6d68] text-[var(--color-ink-secondary)]">
            A temporary display issue interrupted the storefront. Please retry or return to the main
            page.
          </p>

          {error.digest ? (
            <p className="mt-4 text-xs tracking-wide text-[#6e6d68] text-[var(--color-ink-secondary)]">
              Reference: <span className="tabular-nums">{error.digest}</span>
            </p>
          ) : null}

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center border border-[#26150e] bg-[#26150e] px-6 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[#343430] motion-reduce:transition-none sm:w-auto"
            >
              Try again
            </button>
            <a
              href="/"
              className="inline-flex min-h-11 w-full items-center justify-center border border-[#eeede9] bg-[#ffffff] px-6 text-sm font-medium text-[#26150e] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:border-[#26150e] motion-reduce:transition-none sm:w-auto"
            >
              Return to storefront
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
