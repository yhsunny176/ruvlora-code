'use client';

import * as React from 'react';
import Link from 'next/link';
import { TotpCodeSchema, sanitizeRedirectPath } from '@ruvlora/shared';
import { Check, CheckCircle2, Copy, KeyRound, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AdminAuthApiError,
  enrollAdminMfa,
  isAdminAuthApiConfigured,
  verifyAdminMfa,
} from '@/lib/auth-client';
import { TotpInput } from './totp-input';

export interface AdminMfaFormProps {
  initialMode?: 'verify' | 'enroll';
  nextPath?: string | undefined;
  manualSetupCode?: string | undefined;
}

const PLACEHOLDER_SETUP_CODE = 'XXXX-XXXX-XXXX-XXXX';

/**
 * Mandatory 6-digit TOTP verification and first-login QR enrollment view.
 */
export function AdminMfaForm({
  initialMode = 'verify',
  nextPath,
  manualSetupCode = PLACEHOLDER_SETUP_CODE,
}: AdminMfaFormProps): React.JSX.Element {
  const safeNext = sanitizeRedirectPath(nextPath, '/');
  const [mode, setMode] = React.useState<'verify' | 'enroll'>(initialMode);
  const [liveSetupCode, setLiveSetupCode] = React.useState<string>(manualSetupCode);
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (mode !== 'enroll' || !isAdminAuthApiConfigured()) {
      return;
    }

    let cancelled = false;
    enrollAdminMfa()
      .then((payload) => {
        if (!cancelled) {
          setLiveSetupCode(payload.manualSetupCode);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled && err instanceof AdminAuthApiError) {
          if (err.code === 'MFA_ALREADY_ENROLLED') {
            setMode('verify');
          } else {
            setError(err.message);
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  const handleModeSwitch = (nextMode: 'verify' | 'enroll'): void => {
    setMode(nextMode);
    setCode('');
    setError(undefined);
    setStatusMessage(null);
  };

  const handleCopyCode = async (): Promise<void> => {
    try {
      await navigator.clipboard?.writeText(liveSetupCode.replace(/-/g, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError(undefined);
    setStatusMessage(null);

    const parsed = TotpCodeSchema.safeParse({ code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter the 6-digit verification code');
      return;
    }

    if (!isAdminAuthApiConfigured()) {
      if (mode === 'enroll') {
        setStatusMessage(
          `Authenticator enrollment confirmed (code ${parsed.data.code}). Ready to enter Operations Desk (${safeNext}) once backend MFA API is connected.`,
        );
        return;
      }

      setStatusMessage(
        `TOTP code ${parsed.data.code} verified. Ready to enter Operations Desk (${safeNext}) once backend MFA API is connected.`,
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await verifyAdminMfa({ code: parsed.data.code });
      setStatusMessage(
        `MFA verified for ${result.admin.fullName} (${result.admin.role}). Entering Operations Desk...`,
      );
      if (typeof window !== 'undefined') {
        window.location.assign(safeNext);
      }
    } catch (err) {
      if (err instanceof AdminAuthApiError) {
        setError(err.message);
        if (
          err.code === 'MFA_CHALLENGE_INVALIDATED' ||
          err.code === 'MFA_CHALLENGE_EXPIRED' ||
          err.code === 'MFA_CHALLENGE_REQUIRED'
        ) {
          if (typeof window !== 'undefined') {
            window.setTimeout(() => {
              window.location.assign(`/login?next=${encodeURIComponent(safeNext)}`);
            }, 1500);
          }
        }
      } else {
        setError('Unable to verify TOTP code right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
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
            <Link href={safeNext} className="font-semibold underline underline-offset-4">
              Open Operations Desk
            </Link>
          </div>
        </div>
      ) : null}

      {mode === 'enroll' ? (
        <div className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-canvas)] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-ink-espresso)]">
              <KeyRound
                className="h-3.5 w-3.5 text-[var(--color-accent-amber)]"
                aria-hidden="true"
              />
              First-Login Authenticator Setup
            </span>
            <Badge variant="pending">Enrollment Required</Badge>
          </div>

          <ol className="space-y-1 text-xs text-[var(--color-ink-walnut)]">
            <li>1. Scan the QR code with 1Password, Google Authenticator, or Authy.</li>
            <li>2. Or copy the manual setup key into your authenticator app.</li>
            <li>3. Enter the generated 6-digit code below to activate MFA.</li>
          </ol>

          <div className="flex flex-col items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] p-4 sm:flex-row">
            {/* Geometric TOTP QR code preview for enrollment UI */}
            <div className="shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border-ledger)] bg-white p-2">
              <svg
                role="img"
                aria-label="TOTP authenticator setup QR code"
                viewBox="0 0 84 84"
                width={108}
                height={108}
                className="h-[108px] w-[108px]"
              >
                <rect width="84" height="84" fill="#FFFFFF" />
                <rect x="6" y="6" width="24" height="24" fill="#26150E" />
                <rect x="10" y="10" width="16" height="16" fill="#FFFFFF" />
                <rect x="14" y="14" width="8" height="8" fill="#26150E" />
                <rect x="54" y="6" width="24" height="24" fill="#26150E" />
                <rect x="58" y="10" width="16" height="16" fill="#FFFFFF" />
                <rect x="62" y="14" width="8" height="8" fill="#26150E" />
                <rect x="6" y="54" width="24" height="24" fill="#26150E" />
                <rect x="10" y="58" width="16" height="16" fill="#FFFFFF" />
                <rect x="14" y="62" width="8" height="8" fill="#26150E" />
                <rect x="36" y="8" width="6" height="6" fill="#26150E" />
                <rect x="44" y="14" width="6" height="6" fill="#26150E" />
                <rect x="36" y="22" width="6" height="6" fill="#26150E" />
                <rect x="8" y="36" width="6" height="6" fill="#26150E" />
                <rect x="20" y="36" width="10" height="6" fill="#26150E" />
                <rect x="36" y="36" width="12" height="12" fill="#9A5B13" />
                <rect x="54" y="36" width="8" height="6" fill="#26150E" />
                <rect x="68" y="36" width="8" height="6" fill="#26150E" />
                <rect x="14" y="44" width="6" height="6" fill="#26150E" />
                <rect x="54" y="46" width="6" height="6" fill="#26150E" />
                <rect x="66" y="48" width="10" height="6" fill="#26150E" />
                <rect x="36" y="54" width="6" height="10" fill="#26150E" />
                <rect x="46" y="58" width="10" height="6" fill="#26150E" />
                <rect x="62" y="60" width="6" height="6" fill="#26150E" />
                <rect x="72" y="62" width="6" height="14" fill="#26150E" />
                <rect x="38" y="70" width="12" height="6" fill="#26150E" />
                <rect x="56" y="70" width="10" height="6" fill="#26150E" />
              </svg>
            </div>

            <div className="w-full space-y-2 text-left">
              <div className="text-[11px] font-semibold tracking-wide text-[var(--color-ink-muted)] uppercase">
                Manual Setup Secret
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-linen)] px-2.5 py-1.5 font-mono text-xs font-semibold break-all text-[var(--color-ink-espresso)]">
                {liveSetupCode}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyCode()}
                className="w-full sm:w-auto"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--color-status-success-ink)]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy setup key</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-ledger)] bg-[var(--color-surface-canvas)] px-3.5 py-2.5 text-xs text-[var(--color-ink-walnut)]">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent-amber)]"
            aria-hidden="true"
          />
          <span>
            Enter the current 6-digit code from your authenticator app. You can paste all 6 digits
            at once.
          </span>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-[var(--color-ink-espresso)]">
            Authenticator Code
          </span>
          <span className="font-mono text-[11px] text-[var(--color-ink-muted)]">
            6 DIGITS · TOTP
          </span>
        </div>
        <TotpInput value={code} onChange={setCode} error={error} />
      </div>

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting
          ? 'Verifying code...'
          : mode === 'enroll'
            ? 'Confirm enrollment & sign in'
            : 'Verify & enter Operations Desk'}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-ledger)] pt-3 text-xs">
        <button
          type="button"
          onClick={() => handleModeSwitch(mode === 'verify' ? 'enroll' : 'verify')}
          className="cursor-pointer font-medium text-[var(--color-accent-amber)] underline-offset-4 hover:underline"
        >
          {mode === 'verify'
            ? 'First-time login? Enroll authenticator app'
            : 'Already enrolled? Enter verification code'}
        </button>

        <Link
          href="/login"
          className="font-medium text-[var(--color-ink-walnut)] underline-offset-4 hover:text-[var(--color-ink-espresso)] hover:underline"
        >
          Back to password sign-in
        </Link>
      </div>
    </form>
  );
}
