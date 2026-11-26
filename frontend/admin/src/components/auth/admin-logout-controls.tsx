'use client';

import * as React from 'react';
import Link from 'next/link';
import { LogOut, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface AdminLogoutButtonProps {
  className?: string | undefined;
}

/**
 * Compact Operations Desk sign-out trigger for the sidebar footer and mobile header.
 */
export function AdminLogoutButton({ className }: AdminLogoutButtonProps): React.JSX.Element {
  const [signedOutNotice, setSignedOutNotice] = React.useState(false);

  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setSignedOutNotice(true)}
        className="w-full justify-center"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sign out</span>
      </Button>
      {signedOutNotice ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-1.5 text-[11px] leading-snug text-[var(--color-ink-walnut)]"
        >
          Session ended (preview).{' '}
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

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={() =>
            setFeedback(
              'Current browser session queued for sign-out once backend auth API is connected.',
            )
          }
          className="flex-1"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign out</span>
        </Button>

        <Button
          type="button"
          variant="danger"
          size="md"
          onClick={() =>
            setFeedback(
              'All active Operations Desk sessions queued for global revocation once backend auth API is connected.',
            )
          }
          className="flex-1"
        >
          <ShieldOff className="h-4 w-4" aria-hidden="true" />
          <span>Sign out all devices</span>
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
