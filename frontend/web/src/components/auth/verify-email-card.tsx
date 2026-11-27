'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, MailCheck } from 'lucide-react';
import {
  AuthApiError,
  isAuthApiConfigured,
  resendCustomerVerification,
  verifyCustomerEmail,
} from '@/lib/auth-client';
import { TurnstileField } from './turnstile-field';

/**
 * Deduplicates single-use email verification requests per token across React 19 Strict Mode
 * double-mount lifecycles so the second mount reuses the first request's result instead of
 * re-submitting an already-consumed single-use token.
 */
const verifyEmailPromiseCache = new Map<string, Promise<{ verified: boolean; message: string }>>();

export function verifyCustomerEmailOnce(
  token: string,
): Promise<{ verified: boolean; message: string }> {
  const existing = verifyEmailPromiseCache.get(token);
  if (existing) {
    return existing;
  }
  const request = verifyCustomerEmail(token);
  verifyEmailPromiseCache.set(token, request);
  return request;
}

export function clearVerifyEmailPromiseCache(): void {
  verifyEmailPromiseCache.clear();
}

export interface VerifyEmailCardProps {
  token?: string | undefined;
  email?: string | undefined;
  status?: string | undefined;
}

export function VerifyEmailCard({ token, email, status }: VerifyEmailCardProps): React.JSX.Element {
  const [cooldown, setCooldown] = React.useState(0);
  const [resentNotice, setResentNotice] = React.useState<string | null>(null);
  const [resendError, setResendError] = React.useState<string | null>(null);
  const [verifyState, setVerifyState] = React.useState<'idle' | 'verified' | 'failed'>('idle');
  const [verifyMessage, setVerifyMessage] = React.useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  React.useEffect(() => {
    if (!token || token.trim().length < 16 || !isAuthApiConfigured()) {
      return;
    }

    let cancelled = false;
    verifyCustomerEmailOnce(token.trim())
      .then((res) => {
        if (!cancelled) {
          setVerifyState('verified');
          setVerifyMessage(res.message);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setVerifyState('failed');
          setVerifyMessage(
            err instanceof AuthApiError
              ? err.message
              : 'This verification link is invalid or has expired.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleResend = async (): Promise<void> => {
    if (cooldown > 0) {
      return;
    }
    setResendError(null);
    setCooldown(60);

    if (email && isAuthApiConfigured()) {
      try {
        const res = await resendCustomerVerification({ email, turnstileToken });
        setResentNotice(res.message);
        setTurnstileResetKey((k) => k + 1);
        return;
      } catch (err) {
        setTurnstileResetKey((k) => k + 1);
        setResendError(
          err instanceof AuthApiError
            ? err.message
            : 'Unable to resend verification email right now.',
        );
        return;
      }
    }

    setResentNotice(
      email
        ? `If ${email} is pending verification, a new link has been queued.`
        : 'If your account is pending verification, a new link has been queued.',
    );
  };

  if (
    status === 'expired' ||
    verifyState === 'failed' ||
    (token !== undefined && token.trim().length > 0 && token.trim().length < 16)
  ) {
    return (
      <div role="alert" className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-[4px] border border-[#e2b4b4] bg-[#fdf4f4] px-3.5 py-3 text-sm text-[#9b2c2c]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {verifyMessage ??
              'This verification link is invalid or has expired. Request a new verification email below.'}
          </span>
        </div>

        <TurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

        <button
          type="button"
          disabled={cooldown > 0}
          onClick={() => void handleResend()}
          className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
        >
          {cooldown > 0 ? `Resend available in ${cooldown}s` : 'Resend verification email'}
        </button>

        {resentNotice ? (
          <p role="status" aria-live="polite" className="text-center text-xs text-[#1e5631]">
            {resentNotice}
          </p>
        ) : null}
        {resendError ? (
          <p role="alert" className="text-center text-xs text-[#9b2c2c]">
            {resendError}
          </p>
        ) : null}
      </div>
    );
  }

  if (token && token.trim().length >= 16) {
    return (
      <div role="status" aria-live="polite" className="space-y-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#b7d9c4] bg-[#f3faf5] text-[#1e5631]">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-[var(--color-ink-brand)]">
            {verifyState === 'verified' ? 'Email verified' : 'Email verification ready'}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink-secondary)]">
            {verifyMessage ??
              'Your verification token was received. Full automatic token confirmation activates once the auth API is connected.'}
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] motion-reduce:transition-none"
        >
          Continue to sign in
        </Link>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <div className="flex items-start gap-3 rounded-[4px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-subtle)] p-4">
        <MailCheck
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-ink-brand)]"
          aria-hidden="true"
        />
        <div className="space-y-1 text-sm text-[var(--color-ink-secondary)]">
          <p className="font-medium text-[var(--color-ink-brand)]">Check your inbox</p>
          <p>
            {email
              ? `We sent a single-use verification link (valid for 24 hours) to ${email}.`
              : 'Open the single-use verification link sent to your email address (valid for 24 hours).'}
          </p>
        </div>
      </div>

      <TurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      <button
        type="button"
        disabled={cooldown > 0}
        onClick={() => void handleResend()}
        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-elevated)] px-5 text-sm font-medium text-[var(--color-ink-brand)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-ink-brand)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {cooldown > 0 ? `Resend available in ${cooldown}s` : 'Resend verification email'}
      </button>

      {resentNotice ? <p className="text-center text-xs text-[#1e5631]">{resentNotice}</p> : null}
      {resendError ? (
        <p role="alert" className="text-center text-xs text-[#9b2c2c]">
          {resendError}
        </p>
      ) : null}

      <div className="pt-1 text-center">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-ink-brand)] underline underline-offset-4 hover:opacity-80"
        >
          Return to sign in
        </Link>
      </div>
    </div>
  );
}
