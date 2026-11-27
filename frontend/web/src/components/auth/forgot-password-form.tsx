'use client';

import * as React from 'react';
import Link from 'next/link';
import { ForgotPasswordSchema } from '@ruvlora/shared';
import { MailCheck } from 'lucide-react';
import { AuthApiError, isAuthApiConfigured, requestCustomerPasswordReset } from '@/lib/auth-client';
import { TurnstileField } from './turnstile-field';

export function ForgotPasswordForm(): React.JSX.Element {
  const [email, setEmail] = React.useState('');
  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(null);

    const parsed = ForgotPasswordSchema.safeParse({
      email,
      turnstileToken,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid email address');
      return;
    }

    if (!isAuthApiConfigured()) {
      setSubmitted(true);
      return;
    }

    setIsSubmitting(true);
    try {
      await requestCustomerPasswordReset({
        email: parsed.data.email,
        turnstileToken: parsed.data.turnstileToken,
      });
      setSubmitted(true);
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      setError(
        err instanceof AuthApiError
          ? err.message
          : 'Unable to send password reset instructions right now.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div role="status" aria-live="polite" className="space-y-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] text-[var(--color-ink-brand)]">
          <MailCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-[var(--color-ink-brand)]">Check your email</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-secondary)]">
            If an account exists for that email address, we&apos;ve sent a password reset link valid
            for 30 minutes.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] motion-reduce:transition-none"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="forgot-email"
          className="block text-sm font-medium text-[var(--color-ink-brand)]"
        >
          Email Address
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'forgot-email-error' : undefined}
          className="h-11 w-full rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-background)] px-3.5 text-sm text-[var(--color-ink-primary)] transition-colors duration-150 placeholder:text-[var(--color-ink-placeholder)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-elevated)] focus:outline-none"
        />
        {error ? (
          <p id="forgot-email-error" role="alert" className="text-xs text-[#9b2c2c]">
            {error}
          </p>
        ) : null}
      </div>

      <TurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {isSubmitting ? 'Sending reset link...' : 'Send reset link'}
      </button>
    </form>
  );
}
