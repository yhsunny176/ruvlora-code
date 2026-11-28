'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { LogOut, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AdminAuthApiError,
  isAdminAuthApiConfigured,
  logoutAdmin,
  logoutAllAdminSessions,
} from '@/lib/auth-client';

const goToLogin = (): void => window.location.assign('/login');

export interface AdminLogoutButtonProps {
  className?: string | undefined;
}

/**
 * Compact Operations Desk sign-out trigger for the sidebar footer and mobile header.
 */
export function AdminLogoutButton({ className }: AdminLogoutButtonProps): React.JSX.Element {
  const [isBusy, setIsBusy] = React.useState(false);

  const handleSignOut = async (): Promise<void> => {
    if (!isAdminAuthApiConfigured()) {
      toast.info('Session ended.', { action: { label: 'Go to login', onClick: goToLogin } });
      return;
    }

    setIsBusy(true);
    try {
      await logoutAdmin();
    } finally {
      setIsBusy(false);
      toast.success('Session ended.');
      goToLogin();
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
    </div>
  );
}

/**
 * Full session revocation actions for /account (single device and all devices).
 */
export function AdminSessionActions(): React.JSX.Element {
  const [busyMode, setBusyMode] = React.useState<'single' | 'all' | null>(null);

  const handleAction = async (mode: 'single' | 'all'): Promise<void> => {
    if (!isAdminAuthApiConfigured()) {
      toast.info(
        mode === 'all'
          ? 'All active Operations Desk sessions queued for global revocation once backend auth API is connected.'
          : 'Current browser session queued for sign-out once backend auth API is connected.',
        { action: { label: 'Go to login', onClick: goToLogin } },
      );
      return;
    }

    setBusyMode(mode);
    try {
      if (mode === 'all') {
        await logoutAllAdminSessions();
        toast.success('All active Operations Desk sessions have been revoked.');
      } else {
        await logoutAdmin();
        toast.success('Signed out of this browser session.');
      }
      goToLogin();
    } catch (err) {
      toast.error(
        err instanceof AdminAuthApiError ? err.message : 'Unable to sign out. Please try again.',
      );
    } finally {
      setBusyMode(null);
    }
  };

  return (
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
  );
}
