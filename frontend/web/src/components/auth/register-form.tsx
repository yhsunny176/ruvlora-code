'use client';

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { CustomerRegisterSchema } from '@ruvlora/shared';
import { MailCheck } from 'lucide-react';
import { AuthApiError, isAuthApiConfigured, registerCustomer } from '@/lib/auth-client';
import { PasswordInput } from './password-input';
import { PasswordStrengthMeter } from './password-strength-meter';
import { TurnstileField } from './turnstile-field';
import { RateLimitNotice, retryAfterFrom } from './rate-limit-notice';

interface RegisterErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  acceptTerms?: string;
}

export function RegisterForm(): React.JSX.Element {
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [acceptTerms, setAcceptTerms] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);
  const [errors, setErrors] = React.useState<RegisterErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [retryUntil, setRetryUntil] = React.useState<number | null>(null);
  const clearRetry = React.useCallback(() => setRetryUntil(null), []);
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors({});

    const parsed = CustomerRegisterSchema.safeParse({
      fullName,
      email,
      phone,
      password,
      confirmPassword,
      acceptTerms,
      turnstileToken,
    });

    if (!parsed.success) {
      const nextErrors: RegisterErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof RegisterErrors | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    if (!isAuthApiConfigured()) {
      setSubmittedEmail(parsed.data.email);
      return;
    }

    setIsSubmitting(true);
    try {
      await registerCustomer({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        password: parsed.data.password,
        confirmPassword: parsed.data.confirmPassword,
        acceptTerms: parsed.data.acceptTerms,
        turnstileToken: parsed.data.turnstileToken,
      });
      setSubmittedEmail(parsed.data.email);
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      const wait = retryAfterFrom(err);
      if (wait) {
        setRetryUntil(Date.now() + wait * 1000);
      } else {
        toast.error(
          err instanceof AuthApiError
            ? err.message
            : 'Unable to create your account right now. Please try again.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedEmail) {
    return (
      <div role="status" aria-live="polite" className="space-y-5 text-center">
        <div className="border-hairline bg-surface-subtle text-brand mx-auto flex h-12 w-12 items-center justify-center rounded-full border">
          <MailCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-brand text-lg font-semibold">Verify your email</h2>
          <p className="text-secondary text-sm leading-relaxed">
            Email verification is required before signing in. We prepared a verification link for{' '}
            <span className="text-brand font-medium">{submittedEmail}</span>.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <Link
            href={`/verify-email?email=${encodeURIComponent(submittedEmail)}`}
            className="bg-brand ease-editorial hover:bg-primary inline-flex h-11 w-full items-center justify-center rounded-[4px] px-5 text-sm font-medium text-white transition-colors duration-[250ms] motion-reduce:transition-none"
          >
            Continue to email verification
          </Link>
          <Link
            href="/login"
            className="border-hairline bg-surface-elevated text-brand ease-editorial hover:border-brand inline-flex h-11 w-full items-center justify-center rounded-[4px] border px-5 text-sm font-medium transition-colors duration-[250ms] motion-reduce:transition-none"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
      {/* Row 1: Full Name + BD Phone (2 columns on sm+) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="register-full-name" className="text-brand block text-sm font-medium">
            Full Name<span className="text-badge-discount">*</span>
          </label>
          <input
            id="register-full-name"
            required
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="e.g. Nusrat Jahan"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'register-full-name-error' : undefined}
            className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-11 w-full rounded-[4px] border px-3.5 text-sm transition-colors duration-150 focus:outline-none"
          />
          {errors.fullName ? (
            <p id="register-full-name-error" role="alert" className="text-xs text-[#9b2c2c]">
              {errors.fullName}
            </p>
          ) : null}
        </div>

        <div className="space-y-1">
          <label htmlFor="register-phone" className="text-brand block text-sm font-medium">
            Phone Number<span className="text-badge-discount">*</span>
          </label>
          <input
            id="register-phone"
            required
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="01712345678"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'register-phone-error' : undefined}
            className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-11 w-full rounded-[4px] border px-3.5 text-sm transition-colors duration-150 focus:outline-none"
          />
          {errors.phone ? (
            <p id="register-phone-error" role="alert" className="text-xs text-[#9b2c2c]">
              {errors.phone}
            </p>
          ) : null}
        </div>
      </div>

      {/* Row 2: Full-width Email Address */}
      <div className="space-y-1">
        <label htmlFor="register-email" className="text-brand block text-sm font-medium">
          Email Address<span className="text-badge-discount">*</span>
        </label>
        <input
          id="register-email"
          required
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'register-email-error' : undefined}
          className="border-input-border bg-surface text-primary placeholder:text-placeholder focus:border-focus focus:bg-surface-elevated h-11 w-full rounded-[4px] border px-3.5 text-sm transition-colors duration-150 focus:outline-none"
        />
        {errors.email ? (
          <p id="register-email-error" role="alert" className="text-xs text-[#9b2c2c]">
            {errors.email}
          </p>
        ) : null}
      </div>

      {/* Row 3: Password + Confirm Password (2 columns on sm+) + compact inline strength meter */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <PasswordInput
            id="register-password"
            name="password"
            label="Password"
            required
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
          />
          <PasswordInput
            id="register-confirm-password"
            name="confirmPassword"
            label="Confirm Password"
            required
            autoComplete="new-password"
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={errors.confirmPassword}
          />
        </div>
        <PasswordStrengthMeter password={password} minLength={8} />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="register-terms"
          className="flex min-h-9 cursor-pointer items-center gap-2.5 select-none"
        >
          <input
            id="register-terms"
            name="acceptTerms"
            type="checkbox"
            checked={acceptTerms}
            onChange={(event) => setAcceptTerms(event.target.checked)}
            aria-invalid={Boolean(errors.acceptTerms)}
            aria-describedby={errors.acceptTerms ? 'register-terms-error' : undefined}
            className="border-input-border accent-brand h-4 w-4 shrink-0 rounded-[2px] border"
          />
          <span className="text-secondary text-xs leading-snug">
            I agree to Ruvlora&apos;s{' '}
            <Link href="/terms-and-conditions" className="text-brand underline underline-offset-4">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy-policy" className="text-brand underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {errors.acceptTerms ? (
          <p id="register-terms-error" role="alert" className="text-xs text-[#9b2c2c]">
            {errors.acceptTerms}
          </p>
        ) : null}
      </div>

      {retryUntil ? <RateLimitNotice until={retryUntil} onExpire={clearRetry} /> : null}

      <TurnstileField onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} />

      <button
        type="submit"
        disabled={isSubmitting || retryUntil !== null}
        className="bg-brand ease-editorial hover:bg-primary focus-visible:outline-focus inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[4px] px-5 text-sm font-medium text-white transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        {isSubmitting ? 'Creating account...' : 'Create account'}
      </button>
    </form>
  );
}
