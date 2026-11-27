'use client';

import * as React from 'react';
import Link from 'next/link';
import { ResetPasswordSchema } from '@ruvlora/shared';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthApiError, confirmCustomerPasswordReset, isAuthApiConfigured } from '@/lib/auth-client';
import { PasswordInput } from './password-input';
import { PasswordStrengthMeter } from './password-strength-meter';

export interface ResetPasswordFormProps {
  token?: string | undefined;
}

interface ResetErrors {
  password?: string;
  confirmPassword?: string;
  form?: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps): React.JSX.Element {
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [errors, setErrors] = React.useState<ResetErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [completed, setCompleted] = React.useState(false);

  if (!token || token.trim().length < 16) {
    return (
      <div role="alert" className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-[4px] border border-[#e2b4b4] bg-[#fdf4f4] px-3.5 py-3 text-sm text-[#9b2c2c]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            This password reset link is missing, invalid, or expired. Request a fresh link to
            continue.
          </span>
        </div>
        <Link
          href="/forgot-password"
          className="inline-flex h-11 w-full items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] motion-reduce:transition-none"
        >
          Request a new reset link
        </Link>
      </div>
    );
  }

  if (completed) {
    return (
      <div role="status" aria-live="polite" className="space-y-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#b7d9c4] bg-[#f3faf5] text-[#1e5631]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-[var(--color-ink-brand)]">Password updated</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-secondary)]">
            Your new password is saved. For security, resetting a password signs out all previous
            active sessions.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] motion-reduce:transition-none"
        >
          Sign in with new password
        </Link>
      </div>
    );
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors({});

    const parsed = ResetPasswordSchema.safeParse({
      token,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: ResetErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'password' && !nextErrors.password) {
          nextErrors.password = issue.message;
        } else if (key === 'confirmPassword' && !nextErrors.confirmPassword) {
          nextErrors.confirmPassword = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    if (!isAuthApiConfigured()) {
      setCompleted(true);
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmCustomerPasswordReset({
        token: parsed.data.token,
        password: parsed.data.password,
        confirmPassword: parsed.data.confirmPassword,
      });
      setCompleted(true);
    } catch (err) {
      setErrors({
        form:
          err instanceof AuthApiError
            ? err.message
            : 'Unable to reset your password right now. Please request a fresh link.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errors.form ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[4px] border border-[#e2b4b4] bg-[#fdf4f4] px-3.5 py-3 text-sm text-[#9b2c2c]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errors.form}</span>
        </div>
      ) : null}

      <div className="space-y-2.5">
        <PasswordInput
          id="reset-password"
          name="password"
          label="New Password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />
        <PasswordStrengthMeter password={password} minLength={8} />
      </div>

      <PasswordInput
        id="reset-confirm-password"
        name="confirmPassword"
        label="Confirm New Password"
        autoComplete="new-password"
        placeholder="Re-enter your new password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        error={errors.confirmPassword}
      />

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {isSubmitting ? 'Updating password...' : 'Update password'}
      </button>
    </form>
  );
}
