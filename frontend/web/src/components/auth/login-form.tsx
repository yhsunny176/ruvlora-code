'use client';

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CustomerLoginSchema, parseLoginIdentifier, sanitizeRedirectPath } from '@ruvlora/shared';
import { AuthApiError, isAuthApiConfigured, loginCustomer } from '@/lib/auth-client';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { PasswordInput } from './password-input';
import { TurnstileField } from './turnstile-field';
import { RateLimitNotice, retryAfterFrom } from './rate-limit-notice';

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
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [retryUntil, setRetryUntil] = React.useState<number | null>(null);
  const clearRetry = React.useCallback(() => setRetryUntil(null), []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors({});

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

      toast.info(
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
      toast.success(`Signed in as ${result.user.fullName}. Redirecting...`);
      if (typeof window !== 'undefined') {
        window.location.assign(safeNext);
      }
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      const wait = retryAfterFrom(err);
      if (wait) {
        setRetryUntil(Date.now() + wait * 1000);
      } else if (err instanceof AuthApiError) {
        if (err.code === 'EMAIL_NOT_VERIFIED') {
          const email = normalized?.type === 'email' ? normalized.value : parsed.data.identifier;
          toast.error(err.message, {
            action: {
              label: 'Resend link',
              onClick: () =>
                window.location.assign(`/verify-email?email=${encodeURIComponent(email)}`),
            },
          });
        } else {
          toast.error(err.message);
        }
      } else {
        toast.error('Unable to reach Ruvlora authentication service. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="login-identifier" className="text-brand block text-sm font-medium">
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
          className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-11 w-full rounded-[4px] border px-3.5 text-sm transition-colors duration-150 focus:outline-none"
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
            className="border-input-border accent-brand h-4 w-4 rounded-[2px] border"
          />
          <span className="text-primary text-sm">Remember me for 30 days</span>
        </label>

        <Link
          href="/forgot-password"
          className="text-secondary hover:text-brand inline-flex min-h-11 items-center text-xs font-medium underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      {retryUntil ? <RateLimitNotice until={retryUntil} onExpire={clearRetry} /> : null}

      <TurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      <button
        type="submit"
        disabled={isSubmitting || retryUntil !== null}
        className="bg-brand ease-editorial hover:bg-primary focus-visible:outline-focus inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] px-5 text-sm font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {isSubmitting ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
