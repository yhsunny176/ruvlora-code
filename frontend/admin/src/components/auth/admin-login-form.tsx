'use client';

import * as React from 'react';
import Link from 'next/link';
import { AdminLoginSchema, sanitizeRedirectPath } from '@ruvlora/shared';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminAuthApiError, isAdminAuthApiConfigured, loginAdmin } from '@/lib/auth-client';
import { AdminPasswordInput } from './admin-password-input';
import { AdminTurnstileField } from './admin-turnstile-field';

export interface AdminLoginFormProps {
  nextPath?: string | undefined;
}

interface FieldErrors {
  email?: string;
  password?: string;
  form?: string;
}

/**
 * Operations Desk email + password sign-in form with 7-day device trust ceiling.
 */
export function AdminLoginForm({ nextPath }: AdminLoginFormProps): React.JSX.Element {
  const safeNext = sanitizeRedirectPath(nextPath, '/');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [rememberMe, setRememberMe] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors({});
    setStatusMessage(null);

    const parsed = AdminLoginSchema.safeParse({
      email,
      password,
      rememberMe,
      turnstileToken,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'email' && !nextErrors.email) {
          nextErrors.email = issue.message;
        } else if (key === 'password' && !nextErrors.password) {
          nextErrors.password = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);

    if (!isAdminAuthApiConfigured()) {
      const sessionMode = parsed.data.rememberMe
        ? '7-day persistent device session'
        : '12-hour browser session';

      setStatusMessage(
        `Credentials validated for ${parsed.data.email} (${sessionMode}). Proceed to mandatory 6-digit TOTP verification for ${safeNext}.`,
      );
      setIsSubmitting(false);
      return;
    }

    try {
      const result = await loginAdmin({
        email: parsed.data.email,
        password: parsed.data.password,
        rememberMe: parsed.data.rememberMe,
        turnstileToken: parsed.data.turnstileToken,
      });

      const mfaMode = result.enrollmentRequired ? 'enroll' : 'verify';
      const mfaHref = `/login/mfa?mode=${mfaMode}&next=${encodeURIComponent(safeNext)}`;
      setStatusMessage('Password verified. Redirecting to mandatory TOTP MFA...');
      if (typeof window !== 'undefined') {
        window.location.assign(mfaHref);
      }
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      setErrors({
        form:
          err instanceof AdminAuthApiError
            ? err.message
            : 'Unable to reach Operations Desk authentication service.',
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
          className="border-status-danger-border bg-status-danger-bg text-status-danger-ink flex items-start gap-2.5 rounded-md border px-3.5 py-3 text-xs"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errors.form}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="border-status-success-border bg-status-success-bg text-status-success-ink space-y-2 rounded-md border px-3.5 py-3 text-xs"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
          <div>
            <Link
              href={`/login/mfa?next=${encodeURIComponent(safeNext)}`}
              className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:opacity-80"
            >
              <span>Continue to 6-digit TOTP MFA</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="admin-login-email" className="text-espresso block text-sm font-medium">
          Admin Email
        </label>
        <Input
          id="admin-login-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          placeholder="owner@ruvlora.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'admin-login-email-error' : undefined}
          className={errors.email ? 'border-status-danger-border h-10' : 'h-10'}
        />
        {errors.email ? (
          <p id="admin-login-email-error" role="alert" className="text-status-danger-ink text-xs">
            {errors.email}
          </p>
        ) : null}
      </div>

      <AdminPasswordInput
        id="admin-login-password"
        name="password"
        label="Password"
        autoComplete="current-password"
        placeholder="Enter your admin password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={errors.password}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="admin-login-remember-me"
          className="flex min-h-10 cursor-pointer items-center gap-2.5 select-none"
        >
          <input
            id="admin-login-remember-me"
            name="rememberMe"
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="border-strong accent-amber h-4 w-4 rounded-xs border"
          />
          <span className="text-espresso text-sm">Remember this device (7 days)</span>
        </label>

        <Link
          href="/forgot-password"
          className="text-amber inline-flex min-h-10 items-center text-xs font-medium underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <AdminTurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Signing in...' : 'Sign in'}
      </Button>
    </form>
  );
}
