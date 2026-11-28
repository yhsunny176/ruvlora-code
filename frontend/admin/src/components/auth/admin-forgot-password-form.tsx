'use client';

import * as React from 'react';
import { toast } from 'sonner';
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
      toast.error(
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
        className="border-status-success-border bg-status-success-bg text-status-success-ink space-y-3 rounded-md border p-4 text-xs"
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
      <div className="border-ledger bg-canvas text-walnut flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-xs">
        <Mail className="text-amber mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Enter your invited admin email. For security, confirmation is identical whether or not an
          account matches.
        </span>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="admin-forgot-email" className="text-espresso block text-sm font-medium">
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
          className={emailError ? 'border-status-danger-border h-10' : 'h-10'}
        />
        {emailError ? (
          <p id="admin-forgot-email-error" role="alert" className="text-status-danger-ink text-xs">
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
