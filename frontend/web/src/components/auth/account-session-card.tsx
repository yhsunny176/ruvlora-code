'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, LogOut, ShieldCheck, Smartphone, UserCheck } from 'lucide-react';
import { useStorefrontAuth } from '@/components/providers/auth-provider';

export function AccountSessionCard(): React.JSX.Element {
  const { user, isApiConfigured, signOut, signOutAllDevices } = useStorefrontAuth();
  const [busyAction, setBusyAction] = React.useState<'single' | 'all' | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const canSignOut = Boolean(user) || isApiConfigured;

  const handleSignOut = async (mode: 'single' | 'all'): Promise<void> => {
    setBusyAction(mode);
    setNotice(null);
    try {
      if (mode === 'all') {
        await signOutAllDevices();
        setNotice('Signed out across all devices.');
      } else {
        await signOut();
        setNotice('Signed out of this browser session.');
      }
      if (typeof window !== 'undefined' && isApiConfigured) {
        window.location.assign('/login');
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5">
      {user ? (
        <div className="space-y-1.5 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-semibold text-[var(--color-ink-brand)]">
              <UserCheck className="h-4 w-4 text-[#1e5631]" aria-hidden="true" />
              {user.fullName}
            </span>
            <span className="rounded-[4px] border border-[#b7d9c4] bg-white px-2 py-0.5 text-xs font-medium text-[#1e5631]">
              Active Session
            </span>
          </div>
          <p className="text-xs text-[var(--color-ink-secondary)]">{user.email}</p>
          {user.phone ? (
            <p className="text-xs text-[var(--color-ink-secondary)]">COD Phone: {user.phone}</p>
          ) : null}
          <div className="pt-2">
            <Link
              href="/profile"
              className="inline-flex min-h-11 items-center text-xs font-semibold text-[var(--color-ink-brand)] underline underline-offset-4 transition-opacity hover:opacity-75"
            >
              Edit profile →
            </Link>
          </div>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-3.5 py-2.5 text-xs text-[#1e5631]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div className="space-y-3 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] p-4">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="inline-flex items-center gap-2 font-medium text-[var(--color-ink-brand)]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            Email Verification
          </span>
          <span className="rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-2 py-0.5 text-xs font-medium text-[#1e5631]">
            {user?.emailVerified ? 'Verified' : 'Required'}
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

      {!user ? (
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
      ) : null}

      <div className="border-t border-[var(--color-border-hairline)] pt-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={!canSignOut || busyAction !== null}
            onClick={() => void handleSignOut('single')}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-4 text-xs font-medium text-[var(--color-ink-brand)] transition-colors duration-150 hover:border-[var(--color-ink-brand)] disabled:cursor-not-allowed disabled:text-[var(--color-ink-secondary)] disabled:opacity-70"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {busyAction === 'single' ? 'Signing out...' : 'Sign out'}
          </button>
          <button
            type="button"
            disabled={!canSignOut || busyAction !== null}
            onClick={() => void handleSignOut('all')}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-4 text-xs font-medium text-[var(--color-ink-brand)] transition-colors duration-150 hover:border-[var(--color-ink-brand)] disabled:cursor-not-allowed disabled:text-[var(--color-ink-secondary)] disabled:opacity-70"
          >
            {busyAction === 'all' ? 'Signing out all...' : 'Sign out all devices'}
          </button>
        </div>
      </div>
    </div>
  );
}
