'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogOut,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { CustomerProfileUpdateSchema } from '@ruvlora/shared';
import { AuthApiError, updateCustomerProfile } from '@/lib/auth-client';
import { useStorefrontAuth } from '@/components/providers/auth-provider';

interface ProfileFieldErrors {
  fullName?: string | undefined;
  phone?: string | undefined;
  form?: string | undefined;
}

/**
 * Customer Profile editor & session security panel for Storefront `/profile`.
 */
export function ProfileForm(): React.JSX.Element {
  const { user, isLoading, isApiConfigured, setUser, signOut, signOutAllDevices } =
    useStorefrontAuth();

  const [fullName, setFullName] = React.useState(user?.fullName ?? '');
  const [phone, setPhone] = React.useState(user?.phone ?? '');
  const [errors, setErrors] = React.useState<ProfileFieldErrors>({});
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [busySignOut, setBusySignOut] = React.useState<'single' | 'all' | null>(null);

  React.useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone ?? '');
    }
  }, [user]);

  const isUnchanged =
    Boolean(user) &&
    fullName.trim() === (user?.fullName ?? '') &&
    phone.trim() === (user?.phone ?? '');

  const canSignOut = Boolean(user) || isApiConfigured;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors({});
    setStatusMessage(null);

    const parsed = CustomerProfileUpdateSchema.safeParse({ fullName, phone });
    if (!parsed.success) {
      const nextErrors: ProfileFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'fullName' && !nextErrors.fullName) {
          nextErrors.fullName = issue.message;
        } else if (key === 'phone' && !nextErrors.phone) {
          nextErrors.phone = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    if (!isApiConfigured) {
      setStatusMessage(
        `Preview mode: ready to save "${parsed.data.fullName}" once backend auth API is connected.`,
      );
      return;
    }

    setIsSaving(true);
    try {
      const result = await updateCustomerProfile({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone ?? '',
      });
      setUser(result.user);
      setFullName(result.user.fullName);
      setPhone(result.user.phone ?? '');
      setStatusMessage('Profile updated successfully.');
    } catch (err) {
      if (err instanceof AuthApiError) {
        if (err.code === 'PHONE_IN_USE') {
          setErrors({ phone: err.message });
        } else if (err.errors && err.errors.length > 0) {
          const nextErrors: ProfileFieldErrors = {};
          for (const issue of err.errors) {
            if (issue.field === 'fullName' && !nextErrors.fullName) {
              nextErrors.fullName = issue.message;
            } else if (issue.field === 'phone' && !nextErrors.phone) {
              nextErrors.phone = issue.message;
            }
          }
          if (!nextErrors.fullName && !nextErrors.phone) {
            nextErrors.form = err.message;
          }
          setErrors(nextErrors);
        } else {
          setErrors({ form: err.message });
        }
      } else {
        setErrors({
          form: 'Unable to update your profile right now. Please try again.',
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async (mode: 'single' | 'all'): Promise<void> => {
    setBusySignOut(mode);
    setStatusMessage(null);
    setErrors({});
    try {
      if (mode === 'all') {
        await signOutAllDevices();
        setStatusMessage('Signed out across all devices.');
      } else {
        await signOut();
        setStatusMessage('Signed out of this browser session.');
      }
      if (typeof window !== 'undefined' && isApiConfigured) {
        window.location.assign('/login');
      }
    } finally {
      setBusySignOut(null);
    }
  };

  return (
    <div className="space-y-6">
      {!user && !isLoading ? (
        <div className="border-hairline bg-surface-elevated flex flex-col justify-between gap-3 rounded-[6px] border p-4 sm:flex-row sm:items-center sm:px-6">
          <div className="min-w-0">
            <p className="text-brand text-sm font-medium">Sign in to manage your saved profile</p>
            <p className="text-secondary mt-0.5 text-xs">
              Access your verified email and Cash-on-Delivery contact details.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
            <Link
              href="/login?next=/profile"
              className="bg-brand ease-editorial hover:bg-primary inline-flex h-11 items-center justify-center rounded-[4px] px-4 text-sm font-medium text-white transition-colors duration-[250ms] motion-reduce:transition-none"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="border-input-border bg-surface-elevated text-brand ease-editorial hover:border-brand inline-flex h-11 items-center justify-center rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] motion-reduce:transition-none"
            >
              Create account
            </Link>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left Card: Profile Details Form */}
        <section
          aria-labelledby="profile-details-heading"
          className="border-hairline bg-surface-elevated min-w-0 rounded-[6px] border p-4 sm:p-6 lg:p-7"
        >
          <div className="border-hairline mb-5 border-b pb-4">
            <h2
              id="profile-details-heading"
              className="text-brand text-[20px] leading-[1.2] font-semibold tracking-[-0.015em]"
            >
              Personal Information
            </h2>
            <p className="text-secondary mt-1 text-sm">
              Keep your name and Bangladesh delivery phone number up to date for Cash on Delivery.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {errors.form ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[4px] border border-[#e2b4b4] bg-[#fdf4f4] px-3.5 py-3 text-sm text-[#9b2c2c]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errors.form}</span>
              </div>
            ) : null}

            {statusMessage ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-3.5 py-3 text-sm text-[#1e5631]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{statusMessage}</span>
              </div>
            ) : null}

            {/* Verified Email (Read-Only) */}
            <div className="space-y-1.5">
              <span className="text-brand block text-sm font-medium">Email Address</span>
              <div className="border-hairline bg-surface-subtle flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-[4px] border px-3.5 py-2.5">
                <span className="text-primary min-w-0 text-sm break-all">
                  {user?.email ?? 'Sign in to view your email'}
                </span>
                <span
                  className={
                    user?.emailVerified
                      ? 'shrink-0 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-2 py-0.5 text-xs font-medium text-[#1e5631]'
                      : 'border-hairline bg-surface-elevated text-secondary shrink-0 rounded-[4px] border px-2 py-0.5 text-xs font-medium'
                  }
                >
                  {user?.emailVerified ? 'Verified' : 'Required'}
                </span>
              </div>
            </div>

            {/* Full Name */}
            <div className="space-y-1.5">
              <label htmlFor="profile-full-name" className="text-brand block text-sm font-medium">
                Full Name
              </label>
              <input
                id="profile-full-name"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'profile-full-name-error' : undefined}
                className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-11 w-full rounded-[4px] border px-3.5 text-sm transition-colors duration-150 focus:outline-none"
              />
              {errors.fullName ? (
                <p id="profile-full-name-error" role="alert" className="text-xs text-[#9b2c2c]">
                  {errors.fullName}
                </p>
              ) : null}
            </div>

            {/* Bangladesh Mobile Number */}
            <div className="space-y-1.5">
              <label htmlFor="profile-phone" className="text-brand block text-sm font-medium">
                Bangladesh Phone Number{' '}
                <span className="text-secondary font-normal">(Optional)</span>
              </label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01712345678"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'profile-phone-error' : 'profile-phone-hint'}
                className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-11 w-full rounded-[4px] border px-3.5 text-sm transition-colors duration-150 focus:outline-none"
              />
              <p id="profile-phone-hint" className="text-secondary text-xs">
                Used by our courier partner to coordinate Cash-on-Delivery orders across Bangladesh.
              </p>
              {errors.phone ? (
                <p id="profile-phone-error" role="alert" className="text-xs text-[#9b2c2c]">
                  {errors.phone}
                </p>
              ) : null}
            </div>

            <div className="border-hairline flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                disabled={isSaving || (Boolean(user) && isUnchanged)}
                className="bg-brand ease-editorial hover:bg-primary focus-visible:outline-focus inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] px-6 text-sm font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:w-auto"
              >
                {isSaving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>

        {/* Right Card: Account Security & Sessions */}
        <aside
          aria-labelledby="profile-security-heading"
          className="border-hairline bg-surface-elevated min-w-0 space-y-5 rounded-[6px] border p-4 sm:p-6"
        >
          <div className="border-hairline border-b pb-4">
            <h2
              id="profile-security-heading"
              className="text-brand text-[18px] leading-[1.25] font-semibold tracking-[-0.015em]"
            >
              Account Security
            </h2>
            <p className="text-secondary mt-1 text-xs">
              Verification status, password recovery, and active browser sessions.
            </p>
          </div>

          {user ? (
            <div className="space-y-1 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-brand inline-flex min-w-0 items-center gap-2 truncate font-semibold">
                  <UserCheck className="h-4 w-4 shrink-0 text-[#1e5631]" aria-hidden="true" />
                  <span className="truncate">{user.fullName}</span>
                </span>
                <span className="shrink-0 rounded-[4px] border border-[#b7d9c4] bg-white px-2 py-0.5 text-xs font-medium text-[#1e5631]">
                  Active
                </span>
              </div>
              <p className="text-secondary text-xs break-all">{user.email}</p>
            </div>
          ) : null}

          <div className="border-hairline bg-surface-subtle space-y-3 rounded-[4px] border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-brand inline-flex min-w-0 items-center gap-2 font-medium">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Email Verification
              </span>
              <span className="shrink-0 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-2 py-0.5 text-xs font-medium text-[#1e5631]">
                {user?.emailVerified ? 'Verified' : 'Required'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-brand inline-flex min-w-0 items-center gap-2 font-medium">
                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                Phone SMS OTP
              </span>
              <span className="border-hairline bg-surface-elevated text-secondary shrink-0 rounded-[4px] border px-2 py-0.5 text-xs">
                Coming soon
              </span>
            </div>
          </div>

          <div className="border-hairline space-y-2.5 border-t pt-4">
            <Link
              href="/forgot-password"
              className="border-input-border bg-surface-elevated text-brand ease-editorial hover:border-brand focus-visible:outline-focus inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              Reset password
            </Link>

            <button
              type="button"
              disabled={!canSignOut || busySignOut !== null}
              onClick={() => void handleSignOut('single')}
              className="border-hairline bg-surface-subtle text-brand ease-editorial hover:border-brand focus-visible:outline-focus disabled:text-secondary inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:transition-none"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {busySignOut === 'single' ? 'Signing out...' : 'Sign out'}
            </button>

            <button
              type="button"
              disabled={!canSignOut || busySignOut !== null}
              onClick={() => void handleSignOut('all')}
              className="border-hairline bg-surface-subtle text-brand ease-editorial hover:border-brand focus-visible:outline-focus disabled:text-secondary inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-4 text-sm font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:transition-none"
            >
              {busySignOut === 'all' ? 'Signing out all...' : 'Sign out all devices'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
