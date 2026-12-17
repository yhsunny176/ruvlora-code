'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import type * as React from 'react';
import Link from 'next/link';

export default function StorefrontError({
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
    <main className="bg-surface text-primary flex min-h-[75vh] flex-1 items-center justify-center px-6 py-16">
      <section
        aria-labelledby="storefront-error-heading"
        className="border-hairline bg-surface-elevated w-full max-w-lg border px-8 py-12 text-center"
      >
        <div className="mb-8 flex justify-center">
          <img
            src="/logo/ruvlora-logo-primary.svg"
            alt="Ruvlora"
            width={148}
            height={32}
            className="h-7 w-auto"
          />
        </div>

        <p className="text-accent-gold text-xs font-medium tracking-[0.18em] uppercase">
          Interrupted Experience
        </p>

        <h1
          id="storefront-error-heading"
          className="text-brand mt-3 font-serif text-3xl font-normal tracking-tight sm:text-4xl"
        >
          Something went wrong
        </h1>

        <p className="text-secondary mt-4 text-sm leading-relaxed">
          We encountered an unexpected interruption while loading this page. Your session remains
          safe — please try again or return to our fragrance collection.
        </p>

        {error.digest ? (
          <p className="text-secondary mt-4 text-xs tracking-wide">
            Reference: <span className="tabular-nums">{error.digest}</span>
          </p>
        ) : null}

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => reset()}
            className="border-brand bg-brand ease-editorial hover:bg-primary focus-visible:outline-focus inline-flex min-h-11 w-full cursor-pointer items-center justify-center border px-6 text-sm font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:w-auto"
          >
            Try again
          </button>
          <Link
            href="/"
            className="border-hairline bg-surface-elevated text-brand ease-editorial hover:border-brand focus-visible:outline-focus inline-flex min-h-11 w-full items-center justify-center border px-6 text-sm font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:w-auto"
          >
            Return to storefront
          </Link>
        </div>
      </section>
    </main>
  );
}
