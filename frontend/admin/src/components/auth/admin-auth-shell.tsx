import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface AdminAuthShellProps {
  title: string;
  subtitle?: string | undefined;
  stepBadge?: string | undefined;
  backHref?: string | undefined;
  backLabel?: string | undefined;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Clean, standard e-commerce Operations Desk authentication shell.
 * Supports title-only form boxes (no subtitle required) and enforces zero public signup links.
 */
export function AdminAuthShell({
  title,
  subtitle,
  stepBadge,
  backHref,
  backLabel,
  footer,
  children,
}: AdminAuthShellProps): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-surface-canvas)] text-[var(--color-ink-espresso)]">
      <header className="border-b border-[var(--color-border-ledger)] bg-[var(--color-surface-paper)]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center gap-2.5 focus-visible:rounded-[var(--radius-sm)]"
          >
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={140}
              height={30}
              className="h-7 w-auto"
            />
            <Badge variant="code">OPS DESK</Badge>
          </Link>

          {backHref && backLabel ? (
            <Link
              href={backHref}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--color-ink-walnut)] transition-colors duration-150 hover:text-[var(--color-ink-espresso)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{backLabel}</span>
            </Link>
          ) : stepBadge ? (
            <Badge variant="neutral" className="font-mono text-[11px]">
              {stepBadge}
            </Badge>
          ) : null}
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
        <div className="w-full max-w-[432px]">
          <section
            aria-labelledby="admin-auth-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] p-6 shadow-[0_14px_34px_-18px_rgba(38,21,14,0.14)] sm:p-8"
          >
            <div className="mb-6 border-b border-[var(--color-border-ledger)] pb-4 text-center">
              <h1
                id="admin-auth-heading"
                className="text-2xl font-semibold tracking-tight text-[var(--color-ink-espresso)]"
              >
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-walnut)]">
                  {subtitle}
                </p>
              ) : null}
            </div>

            {children}

            {footer ? (
              <div className="mt-6 border-t border-[var(--color-border-ledger)] pt-4 text-center text-xs text-[var(--color-ink-walnut)]">
                {footer}
              </div>
            ) : null}
          </section>

          <p className="mt-5 text-center text-xs text-[var(--color-ink-muted)]">
            Authorized Ruvlora personnel only. Accounts are provisioned by Owner.
          </p>
        </div>
      </main>
    </div>
  );
}
