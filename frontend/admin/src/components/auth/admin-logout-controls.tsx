'use client';

import * as React from 'react';
import Link from 'next/link';
import { LogOut, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isAdminAuthApiConfigured, logoutAdmin, logoutAllAdminSessions } from '@/lib/auth-client';

export interface AdminLogoutButtonProps {
  className?: string | undefined;
}

/**
 * Compact Operations Desk sign-out trigger for the sidebar footer and mobile header.
 */
export function AdminLogoutButton({ className }: AdminLogoutButtonProps): React.JSX.Element {
  const [signedOutNotice, setSignedOutNotice] = React.useState(false);
  const [isBusy, setIsBusy] = React.useState(false);

  const handleSignOut = async (): Promise<void> => {
    if (!isAdminAuthApiConfigured()) {
      setSignedOutNotice(true);
      return;
    }

    setIsBusy(true);
    try {
      await logoutAdmin();
    } finally {
      setIsBusy(false);
      setSignedOutNotice(true);
      if (typeof window !== 'undefined') {
        window.location.assign('/login');
      }
    }
  };

  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isBusy}
        onClick={() => void handleSignOut()}
        className="w-full justify-center"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{isBusy ? 'Signing out...' : 'Sign out'}</span>
      </Button>
      {signedOutNotice ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-1.5 text-[11px] leading-snug text-[var(--color-ink-walnut)]"
        >
          Session ended.{' '}
          <Link href="/login" className="font-semibold text-[var(--color-accent-amber)] underline">
            Go to /login
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Full session revocation actions for /account (single device and all devices).
 */
export function AdminSessionActions(): React.JSX.Element {
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [busyMode, setBusyMode] = React.useState<'single' | 'all' | null>(null);

  const handleAction = async (mode: 'single' | 'all'): Promise<void> => {
    if (!isAdminAuthApiConfigured()) {
      setFeedback(
        mode === 'all'
          ? 'All active Operations Desk sessions queued for global revocation once backend auth API is connected.'
          : 'Current browser session queued for sign-out once backend auth API is connected.',
      );
      return;
    }

    setBusyMode(mode);
    try {
      if (mode === 'all') {
        await logoutAllAdminSessions();
        setFeedback('All active Operations Desk sessions have been revoked.');
      } else {
        await logoutAdmin();
        setFeedback('Signed out of this browser session.');
      }
      if (typeof window !== 'undefined') {
        window.location.assign('/login');
      }
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          size="md"
          disabled={busyMode !== null}
          onClick={() => void handleAction('single')}
          className="flex-1"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{busyMode === 'single' ? 'Signing out...' : 'Sign out'}</span>
        </Button>

        <Button
          type="button"
          variant="danger"
          size="md"
          disabled={busyMode !== null}
          onClick={() => void handleAction('all')}
          className="flex-1"
        >
          <ShieldOff className="h-4 w-4" aria-hidden="true" />
          <span>{busyMode === 'all' ? 'Revoking all...' : 'Sign out all devices'}</span>
        </Button>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] px-3.5 py-2.5 text-xs text-[var(--color-ink-espresso)]"
        >
          <span>{feedback}</span>
          <Link
            href="/login"
            className="font-semibold text-[var(--color-accent-amber)] underline underline-offset-4"
          >
            Return to /login
          </Link>
        </div>
      ) : null}
    </div>
  );
}
