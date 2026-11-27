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
          className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-status-danger-border)] bg-[var(--color-status-danger-bg)] px-3.5 py-3 text-xs text-[var(--color-status-danger-ink)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errors.form}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-status-success-border)] bg-[var(--color-status-success-bg)] px-3.5 py-3 text-xs text-[var(--color-status-success-ink)]"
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
        <label
          htmlFor="admin-login-email"
          className="block text-sm font-medium text-[var(--color-ink-espresso)]"
        >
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
          className={errors.email ? 'h-10 border-[var(--color-status-danger-border)]' : 'h-10'}
        />
        {errors.email ? (
          <p
            id="admin-login-email-error"
            role="alert"
            className="text-xs text-[var(--color-status-danger-ink)]"
          >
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
        labelRight={
          <Link
            href="/forgot-password"
            className="inline-flex min-h-8 items-center text-xs font-medium text-[var(--color-accent-amber)] underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        }
      />

      <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-canvas)] px-3.5 py-2.5">
        <label
          htmlFor="admin-login-remember-me"
          className="flex min-h-8 cursor-pointer items-center gap-2.5 select-none"
        >
          <input
            id="admin-login-remember-me"
            name="rememberMe"
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="h-4 w-4 rounded-[var(--radius-xs)] border border-[var(--color-border-strong)] accent-[var(--color-accent-amber)]"
          />
          <span className="text-sm font-medium text-[var(--color-ink-espresso)]">
            Remember this device (7 days)
          </span>
        </label>
        <p className="pl-6.5 text-xs text-[var(--color-ink-muted)]">
          Leave unchecked on shared devices (expires on browser close, 12h max).
        </p>
      </div>

      <AdminTurnstileField onTokenChange={setTurnstileToken} />

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Validating credentials...' : 'Sign in & continue to MFA'}
      </Button>
    </form>
  );
}
