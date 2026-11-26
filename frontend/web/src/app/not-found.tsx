import type * as React from 'react';
import Link from 'next/link';

export default function StorefrontNotFound(): React.JSX.Element {
  return (
    <main className="flex min-h-[75vh] flex-1 items-center justify-center bg-[var(--color-surface-background)] px-6 py-16 text-[var(--color-ink-primary)]">
      <section
        aria-labelledby="storefront-not-found-heading"
        className="w-full max-w-lg border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] px-8 py-12 text-center"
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

        <p className="text-xs font-medium tracking-[0.22em] text-[var(--color-accent-gold)] uppercase">
          404
        </p>

        <h1
          id="storefront-not-found-heading"
          className="mt-3 font-serif text-3xl font-normal tracking-tight text-[var(--color-ink-brand)] sm:text-4xl"
        >
          Page not found
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
          The fragrance or collection page you requested may have been moved or is no longer
          available.
        </p>

        <div className="mt-8 flex justify-center">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center border border-[var(--color-ink-brand)] bg-[var(--color-ink-brand)] px-6 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] motion-reduce:transition-none"
          >
            Return to storefront
          </Link>
        </div>
      </section>
    </main>
  );
}
