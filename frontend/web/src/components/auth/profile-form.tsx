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
        <div className="flex flex-col justify-between gap-3 rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] p-4 sm:flex-row sm:items-center sm:px-6">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--color-ink-brand)]">
              Sign in to manage your saved profile
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-secondary)]">
              Access your verified email and Cash-on-Delivery contact details.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row">
            <Link
              href="/login?next=/profile"
              className="inline-flex h-11 items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-4 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] motion-reduce:transition-none"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-11 items-center justify-center rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-elevated)] px-4 text-sm font-medium text-[var(--color-ink-brand)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-ink-brand)] motion-reduce:transition-none"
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
          className="min-w-0 rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] p-4 sm:p-6 lg:p-7"
        >
          <div className="mb-5 border-b border-[var(--color-border-hairline)] pb-4">
            <h2
              id="profile-details-heading"
              className="font-serif text-[24px] leading-[1.15] font-normal tracking-[-0.015em] text-[var(--color-ink-brand)]"
            >
              Personal Information
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">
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
              <span className="block text-sm font-medium text-[var(--color-ink-brand)]">
                Email Address
              </span>
              <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-3.5 py-2.5">
                <span className="min-w-0 text-sm break-all text-[var(--color-ink-primary)]">
                  {user?.email ?? 'Sign in to view your email'}
                </span>
                <span
                  className={
                    user?.emailVerified
                      ? 'shrink-0 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-2 py-0.5 text-xs font-medium text-[#1e5631]'
                      : 'shrink-0 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] px-2 py-0.5 text-xs font-medium text-[var(--color-ink-secondary)]'
                  }
                >
                  {user?.emailVerified ? 'Verified' : 'Required'}
                </span>
              </div>
            </div>

            {/* Full Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-full-name"
                className="block text-sm font-medium text-[var(--color-ink-brand)]"
              >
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
                className="h-11 w-full rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-background)] px-3.5 text-sm text-[var(--color-ink-primary)] transition-colors duration-150 placeholder:text-[var(--color-ink-placeholder)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-elevated)] focus:outline-none"
              />
              {errors.fullName ? (
                <p id="profile-full-name-error" role="alert" className="text-xs text-[#9b2c2c]">
                  {errors.fullName}
                </p>
              ) : null}
            </div>

            {/* Bangladesh Mobile Number */}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-phone"
                className="block text-sm font-medium text-[var(--color-ink-brand)]"
              >
                Bangladesh Phone Number{' '}
                <span className="font-normal text-[var(--color-ink-secondary)]">(Optional)</span>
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
                className="h-11 w-full rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-background)] px-3.5 text-sm text-[var(--color-ink-primary)] transition-colors duration-150 placeholder:text-[var(--color-ink-placeholder)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-elevated)] focus:outline-none"
              />
              <p id="profile-phone-hint" className="text-xs text-[var(--color-ink-secondary)]">
                Used by our courier partner to coordinate Cash-on-Delivery orders across Bangladesh.
              </p>
              {errors.phone ? (
                <p id="profile-phone-error" role="alert" className="text-xs text-[#9b2c2c]">
                  {errors.phone}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-3 border-t border-[var(--color-border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                disabled={isSaving || (Boolean(user) && isUnchanged)}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-6 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:w-auto"
              >
                {isSaving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>

        {/* Right Card: Account Security & Sessions */}
        <aside
          aria-labelledby="profile-security-heading"
          className="min-w-0 space-y-5 rounded-[6px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] p-4 sm:p-6"
        >
          <div className="border-b border-[var(--color-border-hairline)] pb-4">
            <h2
              id="profile-security-heading"
              className="font-serif text-[22px] leading-[1.15] font-normal tracking-[-0.015em] text-[var(--color-ink-brand)]"
            >
              Account Security
            </h2>
            <p className="mt-1 text-xs text-[var(--color-ink-secondary)]">
              Verification status, password recovery, and active browser sessions.
            </p>
          </div>

          {user ? (
            <div className="space-y-1 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] p-3.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-2 truncate font-semibold text-[var(--color-ink-brand)]">
                  <UserCheck className="h-4 w-4 shrink-0 text-[#1e5631]" aria-hidden="true" />
                  <span className="truncate">{user.fullName}</span>
                </span>
                <span className="shrink-0 rounded-[4px] border border-[#b7d9c4] bg-white px-2 py-0.5 text-xs font-medium text-[#1e5631]">
                  Active
                </span>
              </div>
              <p className="text-xs break-all text-[var(--color-ink-secondary)]">{user.email}</p>
            </div>
          ) : null}

          <div className="space-y-3 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[var(--color-ink-brand)]">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Email Verification
              </span>
              <span className="shrink-0 rounded-[4px] border border-[#b7d9c4] bg-[#f3faf5] px-2 py-0.5 text-xs font-medium text-[#1e5631]">
                {user?.emailVerified ? 'Verified' : 'Required'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[var(--color-ink-brand)]">
                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                Phone SMS OTP
              </span>
              <span className="shrink-0 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-elevated)] px-2 py-0.5 text-xs text-[var(--color-ink-secondary)]">
                Coming soon
              </span>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[var(--color-border-hairline)] pt-4">
            <Link
              href="/forgot-password"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-elevated)] px-4 text-sm font-medium text-[var(--color-ink-brand)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] motion-reduce:transition-none"
            >
              <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              Reset password
            </Link>

            <button
              type="button"
              disabled={!canSignOut || busySignOut !== null}
              onClick={() => void handleSignOut('single')}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-4 text-sm font-medium text-[var(--color-ink-brand)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:text-[var(--color-ink-secondary)] disabled:opacity-70 motion-reduce:transition-none"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {busySignOut === 'single' ? 'Signing out...' : 'Sign out'}
            </button>

            <button
              type="button"
              disabled={!canSignOut || busySignOut !== null}
              onClick={() => void handleSignOut('all')}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] px-4 text-sm font-medium text-[var(--color-ink-brand)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:text-[var(--color-ink-secondary)] disabled:opacity-70 motion-reduce:transition-none"
            >
              {busySignOut === 'all' ? 'Signing out all...' : 'Sign out all devices'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
