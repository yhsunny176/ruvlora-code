import type * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Clean, responsive authentication card shell adhering to DESIGN.md tokens.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: AuthShellProps): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-surface-background)] text-[var(--color-ink-primary)]">
      <header className="border-b border-[var(--color-border-hairline)] bg-[var(--color-surface-background)]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:h-[72px] sm:px-6 md:px-8 lg:px-12 xl:px-20">
          <Link
            href="/"
            aria-label="Ruvlora home"
            className="inline-flex min-h-11 items-center rounded-[4px] py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)]"
          >
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={156}
              height={33}
              className="h-7 w-auto sm:h-8"
            />
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[4px] px-2 text-sm font-medium text-[var(--color-ink-secondary)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-ink-brand)] motion-reduce:transition-none"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to store</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-[440px]">
          <section
            aria-labelledby="auth-page-heading"
            className="rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] p-5 sm:p-8"
          >
            <div className="mb-6">
              <h1
                id="auth-page-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-ink-brand)]"
              >
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
                {subtitle}
              </p>
            </div>

            {children}
          </section>

          {footer ? (
            <div className="mt-5 text-center text-sm text-[var(--color-ink-secondary)]">
              {footer}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
