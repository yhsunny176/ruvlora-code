'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import type * as React from 'react';
import './globals.css';

export default function StorefrontGlobalError({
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
    <html lang="en">
      <body className="bg-surface text-primary flex min-h-screen flex-col items-center justify-center bg-[#fdfdfd] px-6 py-16 font-sans text-[#343430] antialiased">
        <main className="border-hairline bg-surface-elevated w-full max-w-lg border border-[#eeede9] bg-[#ffffff] px-8 py-12 text-center">
          <div className="mb-8 flex justify-center">
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={148}
              height={32}
              className="h-7 w-auto"
            />
          </div>

          <p className="text-accent-gold text-xs font-medium tracking-[0.18em] text-[#ce9933] uppercase">
            Service Notice
          </p>

          <h1 className="text-brand mt-3 font-serif text-3xl font-normal tracking-tight text-[#26150e] sm:text-4xl">
            Something went wrong
          </h1>

          <p className="text-secondary mt-4 text-sm leading-relaxed text-[#6e6d68]">
            A temporary display issue interrupted the storefront. Please retry or return to the main
            page.
          </p>

          {error.digest ? (
            <p className="text-secondary mt-4 text-xs tracking-wide text-[#6e6d68]">
              Reference: <span className="tabular-nums">{error.digest}</span>
            </p>
          ) : null}

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => reset()}
              className="ease-editorial inline-flex min-h-11 w-full cursor-pointer items-center justify-center border border-[#26150e] bg-[#26150e] px-6 text-sm font-medium text-white transition-colors duration-[250ms] hover:bg-[#343430] motion-reduce:transition-none sm:w-auto"
            >
              Try again
            </button>
            <a
              href="/"
              className="ease-editorial inline-flex min-h-11 w-full items-center justify-center border border-[#eeede9] bg-[#ffffff] px-6 text-sm font-medium text-[#26150e] transition-colors duration-[250ms] hover:border-[#26150e] motion-reduce:transition-none sm:w-auto"
            >
              Return to storefront
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
