'use client';

import * as React from 'react';
import Link from 'next/link';
import { AdminResetPasswordSchema, evaluatePasswordStrength } from '@ruvlora/shared';
import { AlertTriangle, Check, CheckCircle2, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AdminAuthApiError,
  confirmAdminPasswordReset,
  isAdminAuthApiConfigured,
} from '@/lib/auth-client';
import { AdminPasswordInput } from './admin-password-input';

export interface AdminResetPasswordFormProps {
  token?: string | undefined;
}

interface FieldErrors {
  password?: string;
  confirmPassword?: string;
  form?: string;
}

/**
 * Admin password reset form enforcing the 12+ character uppercase/lowercase/digit/symbol policy.
 */
export function AdminResetPasswordForm({ token }: AdminResetPasswordFormProps): React.JSX.Element {
  const normalizedToken = token?.trim() ?? '';
  const hasValidTokenFormat = normalizedToken.length >= 16;

  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [completed, setCompleted] = React.useState(false);

  const strength = React.useMemo(() => evaluatePasswordStrength(password, 12), [password]);

  if (!hasValidTokenFormat) {
    return (
      <div
        role="alert"
        className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-status-danger-border)] bg-[var(--color-status-danger-bg)] p-4 text-xs text-[var(--color-status-danger-ink)]"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Reset link missing, invalid, or expired</p>
            <p className="leading-relaxed">
              Admin password reset tokens expire after 30 minutes and can only be used once.
            </p>
          </div>
        </div>
        <Link href="/forgot-password" className="inline-block">
          <Button variant="outline" size="sm">
            Request a new reset link
          </Button>
        </Link>
      </div>
    );
  }

  if (completed) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-status-success-border)] bg-[var(--color-status-success-bg)] p-4 text-xs text-[var(--color-status-success-ink)]"
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Admin password updated</p>
            <p className="leading-relaxed">
              All active Operations Desk sessions have been revoked. Sign in again with your new
              password and 6-digit TOTP authenticator.
            </p>
          </div>
        </div>
        <Link href="/login" className="inline-block">
          <Button variant="primary" size="sm">
            Return to Admin Sign In
          </Button>
        </Link>
      </div>
    );
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors({});

    const parsed = AdminResetPasswordSchema.safeParse({
      token: normalizedToken,
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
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

    if (!isAdminAuthApiConfigured()) {
      setCompleted(true);
      return;
    }

    setIsSubmitting(true);
    try {
      await confirmAdminPasswordReset({
        token: parsed.data.token,
        password: parsed.data.password,
        confirmPassword: parsed.data.confirmPassword,
      });
      setCompleted(true);
    } catch (err) {
      setErrors({
        form:
          err instanceof AdminAuthApiError
            ? err.message
            : 'Unable to reset admin password. Request a fresh link.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const policyRules = [
    { label: '12+ characters', met: strength.checks.minLength },
    { label: 'Uppercase (A-Z)', met: strength.checks.hasUpper },
    { label: 'Lowercase (a-z)', met: /[a-z]/.test(password) },
    { label: 'Number (0-9)', met: strength.checks.hasNumber },
    { label: 'Symbol (!@#...)', met: strength.checks.hasSymbol },
  ];

  const strengthBadgeVariant =
    strength.score >= 4 ? 'confirmed' : strength.score >= 2 ? 'pending' : 'danger';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errors.form ? (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--color-status-danger-border)] bg-[var(--color-status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--color-status-danger-ink)]"
        >
          {errors.form}
        </div>
      ) : null}

      <AdminPasswordInput
        id="admin-reset-password"
        name="password"
        label="New Admin Password"
        autoComplete="new-password"
        placeholder="Minimum 12 characters with symbol"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={errors.password}
      />

      <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-canvas)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--color-ink-espresso)]">
            Admin Password Policy
          </span>
          <Badge variant={password ? strengthBadgeVariant : 'neutral'}>
            {password ? strength.label : '12+ chars required'}
          </Badge>
        </div>

        <ul className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
          {policyRules.map((rule) => (
            <li
              key={rule.label}
              className={
                rule.met
                  ? 'inline-flex items-center gap-1.5 font-medium text-[var(--color-status-success-ink)]'
                  : 'inline-flex items-center gap-1.5 text-[var(--color-ink-muted)]'
              }
            >
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <AdminPasswordInput
        id="admin-reset-confirm-password"
        name="confirmPassword"
        label="Confirm New Password"
        autoComplete="new-password"
        placeholder="Re-enter your new admin password"
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        error={errors.confirmPassword}
      />

      <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-status-warning-border)] bg-[var(--color-status-warning-bg)] px-3 py-2.5 text-xs text-[var(--color-status-warning-ink)]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Saving a new password immediately revokes all active Operations Desk sessions on every
          device.
        </span>
      </div>

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Updating admin password...' : 'Update admin password'}
      </Button>
    </form>
  );
}
