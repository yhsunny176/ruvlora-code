'use client';

import * as React from 'react';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';
import Link from 'next/link';
import { toast } from 'sonner';
import { LogOut, ShieldCheck, Smartphone, UserCheck } from 'lucide-react';
import { useStorefrontAuth } from '@/components/providers/auth-provider';

export function AccountSessionCard(): React.JSX.Element {
  const { user, isLoading, isApiConfigured, signOut, signOutAllDevices } = useStorefrontAuth();
  const [busyAction, setBusyAction] = React.useState<'single' | 'all' | null>(null);

  const canSignOut = Boolean(user) || isApiConfigured;

  const handleSignOut = async (mode: 'single' | 'all'): Promise<void> => {
    setBusyAction(mode);
    try {
      if (mode === 'all') {
        await signOutAllDevices();
        toast.success('Signed out across all devices.');
      } else {
        await signOut();
        toast.success('Signed out of this browser session.');
      }
      if (typeof window !== 'undefined' && isApiConfigured) {
        window.location.assign('/login');
      }
    } catch {
      toast.error('Unable to sign out right now. Please try again.');
    } finally {
      setBusyAction(null);
    }
  };

  // Session check still running: don't flash the signed-out state.
  if (isLoading && !user) {
    return (
      <SkeletonRegion label="Loading your account" className="space-y-5">
        <Skeleton className="h-[108px] w-full rounded-[4px]" />
        <Skeleton className="h-[92px] w-full rounded-[4px]" />
        <Skeleton className="h-11 w-full rounded-[4px]" />
      </SkeletonRegion>
    );
  }

  return (
    <div className="space-y-5">
      {user ? (
        <div className="space-y-1.5 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-brand inline-flex items-center gap-2 font-semibold">
              <UserCheck className="h-4 w-4 text-[#1e5631]" aria-hidden="true" />
              {user.fullName}
            </span>
            <span className="rounded-[4px] border border-[#b7d9c4] bg-white px-2 py-0.5 text-xs font-medium text-[#1e5631]">
              Active Session
            </span>
          </div>
          <p className="text-secondary text-xs">{user.email}</p>
          {user.phone ? <p className="text-secondary text-xs">COD Phone: {user.phone}</p> : null}
          <div className="flex flex-wrap gap-x-5 pt-2">
            <Link
              href="/account/orders"
              className="text-brand inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4 transition-opacity hover:opacity-75"
            >
              My orders →
            </Link>
            <Link
              href="/profile"
              className="text-brand inline-flex min-h-11 items-center text-xs font-semibold underline underline-offset-4 transition-opacity hover:opacity-75"
            >
              Edit profile →
            </Link>
          </div>
        </div>
      ) : null}

      <div className="border-hairline bg-surface-subtle space-y-3 rounded-[4px] border p-4">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-brand inline-flex items-center gap-2 font-medium">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            Email Verification
          </span>
          <span className="rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-2 py-0.5 text-xs font-medium text-[#1e5631]">
            {user?.emailVerified ? 'Verified' : 'Required'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-brand inline-flex items-center gap-2 font-medium">
            <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
            Phone SMS OTP
          </span>
          <span className="border-hairline bg-surface-elevated text-secondary rounded-[4px] border px-2 py-0.5 text-xs">
            Coming soon
          </span>
        </div>
      </div>

      {!user ? (
        <div className="space-y-2.5">
          <Link
            href="/login"
            className="bg-brand ease-editorial hover:bg-primary inline-flex h-11 w-full items-center justify-center rounded-[4px] px-5 text-sm font-medium text-white transition-colors duration-[250ms] motion-reduce:transition-none"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="border-input-border bg-surface-elevated text-brand ease-editorial hover:border-brand inline-flex h-11 w-full items-center justify-center rounded-[4px] border px-5 text-sm font-medium transition-colors duration-[250ms] motion-reduce:transition-none"
          >
            Create an account
          </Link>
        </div>
      ) : null}

      <div className="border-hairline border-t pt-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={!canSignOut || busyAction !== null}
            onClick={() => void handleSignOut('single')}
            className="border-hairline bg-surface-subtle text-brand hover:border-brand disabled:text-secondary inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-4 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {busyAction === 'single' ? 'Signing out...' : 'Sign out'}
          </button>
          <button
            type="button"
            disabled={!canSignOut || busyAction !== null}
            onClick={() => void handleSignOut('all')}
            className="border-hairline bg-surface-subtle text-brand hover:border-brand disabled:text-secondary inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-4 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {busyAction === 'all' ? 'Signing out all...' : 'Sign out all devices'}
          </button>
        </div>
      </div>
    </div>
  );
}
