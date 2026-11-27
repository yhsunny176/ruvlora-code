'use client';

import * as React from 'react';
import { ForgotPasswordSchema } from '@ruvlora/shared';
import { CheckCircle2, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AdminAuthApiError,
  isAdminAuthApiConfigured,
  requestAdminPasswordReset,
} from '@/lib/auth-client';
import { AdminTurnstileField } from './admin-turnstile-field';

/**
 * Enumeration-safe Admin password recovery request form.
 */
export function AdminForgotPasswordForm(): React.JSX.Element {
  const [email, setEmail] = React.useState('');
  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);
  const [emailError, setEmailError] = React.useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setEmailError(undefined);

    const parsed = ForgotPasswordSchema.safeParse({
      email,
      turnstileToken,
    });

    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? 'Enter a valid email address');
      return;
    }

    if (!isAdminAuthApiConfigured()) {
      setSubmitted(true);
      return;
    }

    setIsSubmitting(true);
    try {
      await requestAdminPasswordReset({
        email: parsed.data.email,
        turnstileToken: parsed.data.turnstileToken,
      });
      setSubmitted(true);
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      setEmailError(
        err instanceof AdminAuthApiError
          ? err.message
          : 'Unable to send reset instructions right now.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-status-success-border)] bg-[var(--color-status-success-bg)] p-4 text-xs text-[var(--color-status-success-ink)]"
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Reset instructions dispatched</p>
            <p className="leading-relaxed">
              If an authorized Ruvlora admin account exists for that address, password reset
              instructions have been sent. Reset links expire in 30 minutes.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSubmitted(false);
            setEmail('');
          }}
        >
          Send another request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-canvas)] px-3.5 py-2.5 text-xs text-[var(--color-ink-walnut)]">
        <Mail
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent-amber)]"
          aria-hidden="true"
        />
        <span>
          Enter your invited admin email. For security, confirmation is identical whether or not an
          account matches.
        </span>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="admin-forgot-email"
          className="block text-sm font-medium text-[var(--color-ink-espresso)]"
        >
          Admin Email
        </label>
        <Input
          id="admin-forgot-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="owner@ruvlora.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? 'admin-forgot-email-error' : undefined}
          className={emailError ? 'h-10 border-[var(--color-status-danger-border)]' : 'h-10'}
        />
        {emailError ? (
          <p
            id="admin-forgot-email-error"
            role="alert"
            className="text-xs text-[var(--color-status-danger-ink)]"
          >
            {emailError}
          </p>
        ) : null}
      </div>

      <AdminTurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Sending reset instructions...' : 'Send reset instructions'}
      </Button>
    </form>
  );
}
