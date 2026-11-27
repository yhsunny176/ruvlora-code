import type * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export interface AuthShellProps {
  title: string;
  subtitle?: string | undefined;
  maxWidth?: 'sm' | 'md' | 'lg' | undefined;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Standard e-commerce authentication shell matching Ruvlora DESIGN.md tokens.
 * Supports title-only form boxes (no subtitle required) for crisp, low-friction sign-in and sign-up.
 */
export function AuthShell({
  title,
  subtitle,
  maxWidth = 'sm',
  children,
  footer,
}: AuthShellProps): React.JSX.Element {
  const containerWidth =
    maxWidth === 'lg' ? 'max-w-[560px]' : maxWidth === 'md' ? 'max-w-[468px]' : 'max-w-[432px]';

  return (
    <div className="bg-surface-subtle text-primary flex min-h-screen flex-col">
      <header className="border-hairline bg-surface border-b">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:h-[72px] sm:px-6 md:px-8 lg:px-12 xl:px-20">
          <Link
            href="/"
            aria-label="Ruvlora home"
            className="focus-visible:outline-focus inline-flex min-h-11 items-center rounded-[4px] py-1 focus-visible:outline-2 focus-visible:outline-offset-2"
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
            className="text-secondary ease-editorial hover:text-brand inline-flex min-h-11 items-center gap-1.5 rounded-[4px] px-2 text-sm font-medium transition-colors duration-[250ms] motion-reduce:transition-none"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to store</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
        <div className={`w-full ${containerWidth}`}>
          <section
            aria-labelledby="auth-page-heading"
            className="border-hairline bg-surface-elevated rounded-[6px] border p-5 shadow-[0_14px_34px_-18px_rgba(38,21,14,0.12)] sm:p-7"
          >
            <div className="border-hairline mb-5 border-b pb-3.5 text-center">
              <h1
                id="auth-page-heading"
                className="text-brand font-serif text-[30px] leading-[1.1] font-normal tracking-[-0.015em] sm:text-[34px]"
              >
                {title}
              </h1>
              {subtitle ? (
                <p className="text-secondary mt-1.5 text-sm leading-relaxed">{subtitle}</p>
              ) : null}
            </div>

            {children}

            {footer ? (
              <div className="border-hairline text-secondary mt-5 border-t pt-4 text-center text-sm">
                {footer}
              </div>
            ) : null}
          </section>

          <p className="text-muted mt-4 text-center text-xs">
            100% Authentic Fragrances · Cash on Delivery across Bangladesh
          </p>
        </div>
      </main>
    </div>
  );
}
