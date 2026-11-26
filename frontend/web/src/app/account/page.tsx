import type * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import { AuthShell } from '@/components/auth/auth-shell';

export const metadata: Metadata = {
  title: 'Customer Account',
  description: 'Manage your Ruvlora customer session and account security.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CustomerAccountPage(): React.JSX.Element {
  return (
    <AuthShell
      title="Your Account"
      subtitle="Manage your verified email, Cash-on-Delivery contact details, and active sessions."
    >
      <div className="space-y-5">
        <div className="space-y-3 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] p-4">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--color-ink-brand)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Email Verification
            </span>
            <span className="rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-2 py-0.5 text-xs font-medium text-[#1e5631]">
              Required
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--color-ink-brand)]">
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              Phone SMS OTP
            </span>
            <span className="rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] px-2 py-0.5 text-xs text-[var(--color-ink-secondary)]">
              Coming soon
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] motion-reduce:transition-none"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex h-11 w-full items-center justify-center rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-elevated)] px-5 text-sm font-medium text-[var(--color-ink-brand)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-ink-brand)] motion-reduce:transition-none"
          >
            Create an account
          </Link>
        </div>

        <div className="border-t border-[var(--color-border-hairline)] pt-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled
              title="Available once connected to auth session API"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-4 text-xs font-medium text-[var(--color-ink-secondary)] opacity-70"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
            <button
              type="button"
              disabled
              title="Available once connected to auth session API"
              className="inline-flex h-11 flex-1 items-center justify-center rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-4 text-xs font-medium text-[var(--color-ink-secondary)] opacity-70"
            >
              Sign out all devices
            </button>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
