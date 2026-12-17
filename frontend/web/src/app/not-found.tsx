import type * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page Not Found' };

export default function StorefrontNotFound(): React.JSX.Element {
  return (
    <main className="bg-surface text-primary flex min-h-[75vh] flex-1 items-center justify-center px-6 py-16">
      <section
        aria-labelledby="storefront-not-found-heading"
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

        <p className="text-accent-gold text-xs font-medium tracking-[0.22em] uppercase">404</p>

        <h1
          id="storefront-not-found-heading"
          className="text-brand mt-3 font-serif text-3xl font-normal tracking-tight sm:text-4xl"
        >
          Page not found
        </h1>

        <p className="text-secondary mt-4 text-sm leading-relaxed">
          The fragrance or collection page you requested may have been moved or is no longer
          available.
        </p>

        <div className="mt-8 flex justify-center">
          <Link
            href="/"
            className="border-brand bg-brand ease-editorial hover:bg-primary focus-visible:outline-focus inline-flex min-h-11 items-center justify-center border px-6 text-sm font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            Return to storefront
          </Link>
        </div>
      </section>
    </main>
  );
}
