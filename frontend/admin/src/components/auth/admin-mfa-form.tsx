'use client';

import * as React from 'react';
import Link from 'next/link';
import { TotpCodeSchema, sanitizeRedirectPath } from '@ruvlora/shared';
import { Check, CheckCircle2, Copy, KeyRound, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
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
  otpauthUri?: string | undefined;
}

const PLACEHOLDER_SETUP_CODE = 'XXXX-XXXX-XXXX-XXXX';

/**
 * Mandatory 6-digit TOTP verification and first-login QR enrollment view.
 */
export function AdminMfaForm({
  initialMode = 'verify',
  nextPath,
  manualSetupCode = PLACEHOLDER_SETUP_CODE,
  otpauthUri,
}: AdminMfaFormProps): React.JSX.Element {
  const safeNext = sanitizeRedirectPath(nextPath, '/');
  const apiConfigured = isAdminAuthApiConfigured();
  const [mode, setMode] = React.useState<'verify' | 'enroll'>(initialMode);
  const [liveSetupCode, setLiveSetupCode] = React.useState<string>(manualSetupCode);
  const [liveOtpauthUri, setLiveOtpauthUri] = React.useState<string | null>(otpauthUri ?? null);
  const [isEnrolling, setIsEnrolling] = React.useState(false);
  const [enrollRetryCount, setEnrollRetryCount] = React.useState(0);
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (mode !== 'enroll' || !apiConfigured) {
      return;
    }

    let cancelled = false;
    setIsEnrolling(true);
    setError(undefined);

    enrollAdminMfa()
      .then((payload) => {
        if (!cancelled) {
          setLiveSetupCode(payload.manualSetupCode);
          setLiveOtpauthUri(payload.otpauthUri);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLiveOtpauthUri(null);
          if (err instanceof AdminAuthApiError) {
            if (err.code === 'MFA_ALREADY_ENROLLED') {
              setMode('verify');
            } else {
              setError(err.message);
            }
          } else {
            setError('Unable to initialize authenticator setup. Please try again.');
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsEnrolling(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apiConfigured, mode, enrollRetryCount]);

  const previewSecret = liveSetupCode.replace(/[^A-Z2-7]/gi, '') || 'JBSWY3DPEHPK3PXP';
  const qrValue =
    liveOtpauthUri ??
    (!apiConfigured
      ? `otpauth://totp/Ruvlora%20Admin:preview%40ruvlora.com?secret=${previewSecret}&issuer=Ruvlora%20Admin&algorithm=SHA1&digits=6&period=30`
      : null);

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
          className="border-status-success-border bg-status-success-bg text-status-success-ink space-y-2 rounded-md border px-3.5 py-3 text-xs"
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
        <div className="border-ledger bg-canvas space-y-4 rounded-md border p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-espresso inline-flex items-center gap-1.5 text-xs font-semibold">
              <KeyRound className="text-amber h-3.5 w-3.5" aria-hidden="true" />
              First-Login Authenticator Setup
            </span>
            <Badge variant="pending">Enrollment Required</Badge>
          </div>

          <ol className="text-walnut space-y-1 text-xs">
            <li>1. Scan the QR code with 1Password, Google Authenticator, or Authy.</li>
            <li>2. Or copy the manual setup key into your authenticator app.</li>
            <li>3. Enter the generated 6-digit code below to activate MFA.</li>
          </ol>

          <div className="border-strong bg-elevated flex flex-col items-center gap-3 rounded-md border p-4 sm:flex-row">
            <div className="border-ledger shrink-0 rounded-sm border bg-white p-2">
              {isEnrolling ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="text-muted flex h-[160px] w-[160px] items-center justify-center text-center text-xs font-medium"
                >
                  Generating QR...
                </div>
              ) : qrValue ? (
                <QRCodeSVG
                  value={qrValue}
                  size={160}
                  level="M"
                  marginSize={2}
                  bgColor="#FFFFFF"
                  fgColor="#26150E"
                  role="img"
                  aria-label="TOTP authenticator setup QR code"
                  className="h-[160px] w-[160px]"
                />
              ) : (
                <div className="flex h-[160px] w-[160px] flex-col items-center justify-center gap-2 px-2 text-center">
                  <span className="text-status-danger-ink text-xs">QR setup unavailable</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEnrollRetryCount((c) => c + 1)}
                  >
                    Retry QR setup
                  </Button>
                </div>
              )}
            </div>

            <div className="w-full space-y-2 text-left">
              <div className="text-muted text-[11px] font-semibold tracking-wide uppercase">
                Manual Setup Secret
              </div>
              <div className="border-ledger bg-linen text-espresso rounded-sm border px-2.5 py-1.5 font-mono text-xs font-semibold break-all">
                {liveSetupCode}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isEnrolling || (apiConfigured && !liveOtpauthUri)}
                onClick={() => void handleCopyCode()}
                className="w-full sm:w-auto"
              >
                {copied ? (
                  <>
                    <Check className="text-status-success-ink h-3.5 w-3.5" />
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
        <div className="border-ledger bg-canvas text-walnut flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-xs">
          <ShieldCheck className="text-amber mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Enter the current 6-digit code from your authenticator app. You can paste all 6 digits
            at once.
          </span>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-espresso text-sm font-medium">Authenticator Code</span>
          <span className="text-muted font-mono text-[11px]">6 DIGITS · TOTP</span>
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

      <div className="border-ledger flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
        <button
          type="button"
          onClick={() => handleModeSwitch(mode === 'verify' ? 'enroll' : 'verify')}
          className="text-amber cursor-pointer font-medium underline-offset-4 hover:underline"
        >
          {mode === 'verify'
            ? 'First-time login? Enroll authenticator app'
            : 'Already enrolled? Enter verification code'}
        </button>

        <Link
          href="/login"
          className="text-walnut hover:text-espresso font-medium underline-offset-4 hover:underline"
        >
          Back to password sign-in
        </Link>
      </div>
    </form>
  );
}
