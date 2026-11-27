'use client';

import * as React from 'react';
import Link from 'next/link';
import { CustomerLoginSchema, parseLoginIdentifier, sanitizeRedirectPath } from '@ruvlora/shared';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthApiError, isAuthApiConfigured, loginCustomer } from '@/lib/auth-client';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { PasswordInput } from './password-input';
import { TurnstileField } from './turnstile-field';

export interface LoginFormProps {
  nextPath?: string | undefined;
}

/** Customers land on the Storefront homepage after sign-in unless a safe `?next=` path is given. */
export const DEFAULT_POST_LOGIN_PATH = '/';

export function resolvePostLoginRedirect(nextPath: string | null | undefined): string {
  return sanitizeRedirectPath(nextPath, DEFAULT_POST_LOGIN_PATH);
}

interface FieldErrors {
  identifier?: string;
  password?: string;
  form?: string;
}

export function LoginForm({ nextPath }: LoginFormProps): React.JSX.Element {
  const safeNext = resolvePostLoginRedirect(nextPath);
  const { setUser } = useStorefrontAuth();
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [rememberMe, setRememberMe] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [unverifiedEmailHint, setUnverifiedEmailHint] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors({});
    setUnverifiedEmailHint(null);
    setStatusMessage(null);

    const parsed = CustomerLoginSchema.safeParse({
      identifier,
      password,
      rememberMe,
      turnstileToken,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'identifier' && !nextErrors.identifier) {
          nextErrors.identifier = issue.message;
        } else if (key === 'password' && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    const normalized = parseLoginIdentifier(parsed.data.identifier);

    if (!isAuthApiConfigured()) {
      const sessionSummary = parsed.data.rememberMe
        ? '30-day persistent session'
        : 'browser session';
      const targetLabel =
        normalized?.type === 'phone' ? normalized.value : (normalized?.value ?? '');

      setStatusMessage(
        `Ready to sign in as ${targetLabel} (${sessionSummary}, redirect: ${safeNext}) once backend auth API is connected.`,
      );
      setIsSubmitting(false);
      return;
    }

    try {
      const result = await loginCustomer({
        identifier: parsed.data.identifier,
        password: parsed.data.password,
        rememberMe: parsed.data.rememberMe,
        turnstileToken: parsed.data.turnstileToken,
      });
      setUser(result.user);
      setStatusMessage(`Signed in as ${result.user.fullName}. Redirecting...`);
      if (typeof window !== 'undefined') {
        window.location.assign(safeNext);
      }
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      if (err instanceof AuthApiError) {
        if (err.code === 'EMAIL_NOT_VERIFIED') {
          setUnverifiedEmailHint(
            normalized?.type === 'email' ? normalized.value : parsed.data.identifier,
          );
        }
        setErrors({ form: err.message });
      } else {
        setErrors({ form: 'Unable to reach Ruvlora authentication service. Please try again.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errors.form ? (
        <div
          role="alert"
          className="space-y-2 rounded-[4px] border border-[#e2b4b4] bg-[#fdf4f4] px-3.5 py-3 text-sm text-[#9b2c2c]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errors.form}</span>
          </div>
          {unverifiedEmailHint ? (
            <div className="pl-6.5">
              <Link
                href={`/verify-email?email=${encodeURIComponent(unverifiedEmailHint)}`}
                className="text-xs font-semibold underline underline-offset-4 hover:opacity-80"
              >
                Resend verification link →
              </Link>
            </div>
          ) : null}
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

      <div className="space-y-1.5">
        <label
          htmlFor="login-identifier"
          className="block text-sm font-medium text-[var(--color-ink-brand)]"
        >
          Email or Phone Number
        </label>
        <input
          id="login-identifier"
          name="identifier"
          type="text"
          inputMode="email"
          autoComplete="username"
          placeholder="you@example.com or 01712345678"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          aria-invalid={Boolean(errors.identifier)}
          aria-describedby={errors.identifier ? 'login-identifier-error' : undefined}
          className="h-11 w-full rounded-[4px] border border-[var(--color-border-input)] bg-[var(--color-surface-background)] px-3.5 text-sm text-[var(--color-ink-primary)] transition-colors duration-150 placeholder:text-[var(--color-ink-placeholder)] focus:border-[var(--color-border-focus)] focus:bg-[var(--color-surface-elevated)] focus:outline-none"
        />
        {errors.identifier ? (
          <p id="login-identifier-error" role="alert" className="text-xs text-[#9b2c2c]">
            {errors.identifier}
          </p>
        ) : null}
      </div>

      <PasswordInput
        id="login-password"
        name="password"
        label="Password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={errors.password}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="login-remember-me"
          className="flex min-h-11 cursor-pointer items-center gap-2.5 select-none"
        >
          <input
            id="login-remember-me"
            name="rememberMe"
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="h-4 w-4 rounded-[2px] border border-[var(--color-border-input)] accent-[var(--color-ink-brand)]"
          />
          <span className="text-sm text-[var(--color-ink-primary)]">Remember me for 30 days</span>
        </label>

        <Link
          href="/forgot-password"
          className="inline-flex min-h-11 items-center text-xs font-medium text-[var(--color-ink-secondary)] underline-offset-4 hover:text-[var(--color-ink-brand)] hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <TurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-5 text-sm font-medium text-white transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {isSubmitting ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
