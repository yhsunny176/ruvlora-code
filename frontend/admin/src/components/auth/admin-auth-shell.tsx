import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface AdminAuthShellProps {
  title: string;
  subtitle: string;
  stepBadge?: string | undefined;
  backHref?: string | undefined;
  backLabel?: string | undefined;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Apothecary-styled Operations Desk authentication shell.
 * Enforces zero public signup links and consistent mobile-to-desktop framing.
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
    <div className="flex min-h-screen flex-col justify-between bg-[var(--color-surface-canvas)] px-4 py-8 text-[var(--color-ink-espresso)] sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-[460px] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/login"
            className="inline-flex items-center gap-2.5 focus-visible:rounded-[var(--radius-sm)]"
          >
            <img
              src="/logo/ruvlora-logo-primary.svg"
              alt="Ruvlora"
              width={148}
              height={32}
              className="h-8 w-auto"
            />
          </Link>
          <div className="flex items-center gap-2">
            <Badge variant="code">OPS DESK</Badge>
            {stepBadge ? (
              <Badge variant="neutral" className="font-mono text-[11px]">
                {stepBadge}
              </Badge>
            ) : null}
          </div>
        </div>

        {backHref && backLabel ? (
          <div>
            <Link
              href={backHref}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-[var(--color-ink-walnut)] transition-colors duration-150 hover:text-[var(--color-ink-espresso)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{backLabel}</span>
            </Link>
          </div>
        ) : null}

        <main className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-strong)] bg-[var(--color-surface-paper)] shadow-[var(--shadow-sheet)]">
          <header className="border-b border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] px-5 py-4 sm:px-6">
            <h1 className="text-lg font-semibold tracking-tight text-[var(--color-ink-espresso)] sm:text-xl">
              {title}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-walnut)] sm:text-sm">
              {subtitle}
            </p>
          </header>

          <div className="p-5 sm:p-6">{children}</div>

          {footer ? (
            <div className="border-t border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)]/60 px-5 py-3.5 text-xs text-[var(--color-ink-walnut)] sm:px-6">
              {footer}
            </div>
          ) : null}
        </main>

        <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-paper)] px-3.5 py-2.5 text-xs text-[var(--color-ink-walnut)]">
          <Shield
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-accent-amber)]"
            aria-hidden="true"
          />
          <span>Authorized Ruvlora personnel only. Accounts are provisioned by Owner.</span>
        </div>
      </div>

      <footer className="mx-auto mt-8 w-full max-w-[460px] text-center font-mono text-[11px] text-[var(--color-ink-muted)]">
        Ruvlora Operations Desk · Asia/Dhaka · Restricted Access
      </footer>
    </div>
  );
}
