'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { AdminMfaDisableSchema, TotpCodeSchema } from '@ruvlora/shared';
import {
  AlertTriangle,
  Loader2,
  MonitorSmartphone,
  ShieldCheck,
  ShieldOff,
  UserCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  AdminAuthApiError,
  disableAdminMfa,
  enableAdminMfa,
  revokeAdminTrustedDevices,
  setupAdminMfa,
  type AdminMfaEnrollmentPayload,
  type AdminSessionUser,
} from '@/lib/auth-client';
import { useAdminSession } from '@/lib/use-admin-session';
import { AdminPasswordInput } from './admin-password-input';
import { TotpInput } from './totp-input';

const ROLE_LABEL: Record<AdminSessionUser['role'], string> = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
};

const CARD = 'border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border';
const CARD_HEADER =
  'border-ledger bg-linen flex items-center justify-between gap-3 border-b px-5 py-3';

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof AdminAuthApiError ? err.message : fallback;
}

/** Signed-in admin's name, email and role (read-only). */
export function AdminAccountIdentity(): React.JSX.Element {
  const { admin, isLoading } = useAdminSession();

  return (
    <section aria-label="Admin profile details" className={CARD}>
      <div className={CARD_HEADER}>
        <h2 className="text-espresso inline-flex items-center gap-2 text-sm font-semibold">
          <UserCheck className="text-amber h-4 w-4" aria-hidden="true" />
          Your account
        </h2>
        {admin ? <Badge variant="confirmed">{ROLE_LABEL[admin.role]}</Badge> : null}
      </div>

      <dl className="divide-ledger grid grid-cols-1 divide-y text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <dt className="text-muted text-xs font-medium">Name</dt>
          <dd className="text-espresso mt-1 font-semibold">
            {admin?.fullName ?? (isLoading ? 'Loading…' : '—')}
          </dd>
        </div>
        <div className="min-w-0 p-4">
          <dt className="text-muted text-xs font-medium">Email</dt>
          <dd className="text-espresso mt-1 font-mono text-xs font-medium break-all">
            {admin?.email ?? '—'}
          </dd>
        </div>
        <div className="p-4">
          <dt className="text-muted text-xs font-medium">Session length</dt>
          <dd className="text-espresso mt-1 font-mono text-xs font-medium">12h / 7d kept</dd>
        </div>
      </dl>
    </section>
  );
}

/** Two-factor on/off, remembered devices and password reset. */
export function AdminTwoFactorSettings(): React.JSX.Element {
  const { admin, isLoading, isPreviewMode } = useAdminSession();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = React.useState<'disable' | 'enable' | null>(null);
  const [isForgetting, setIsForgetting] = React.useState(false);

  const mfaOn = admin?.mfaEnabled !== false;
  const deviceCount = admin?.trustedDeviceCount ?? 0;

  const applyAdmin = (next: AdminSessionUser): void => {
    queryClient.setQueryData(['admin', 'me'], next);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'me'] });
  };

  const forgetDevices = async (): Promise<void> => {
    if (isPreviewMode) {
      toast.info('Connect the API to manage remembered devices.');
      return;
    }
    setIsForgetting(true);
    try {
      const { revokedCount } = await revokeAdminTrustedDevices();
      toast.success(
        revokedCount === 1
          ? 'Forgot 1 remembered device.'
          : `Forgot ${revokedCount} remembered devices.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin', 'me'] });
    } catch (err) {
      toast.error(errorMessage(err, 'Could not forget remembered devices.'));
    } finally {
      setIsForgetting(false);
    }
  };

  return (
    <section aria-label="Two-factor sign-in" className={CARD}>
      <div className={CARD_HEADER}>
        <h2 className="text-espresso inline-flex items-center gap-2 text-sm font-semibold">
          {mfaOn ? (
            <ShieldCheck className="text-status-success-ink h-4 w-4" aria-hidden="true" />
          ) : (
            <ShieldOff className="text-status-warning-ink h-4 w-4" aria-hidden="true" />
          )}
          Two-factor sign-in
        </h2>
        {isLoading ? null : mfaOn ? (
          <Badge variant="confirmed">On</Badge>
        ) : (
          <Badge variant="pending">Off</Badge>
        )}
      </div>

      <div className="divide-ledger divide-y">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-espresso text-sm font-medium">
              {mfaOn ? 'Authenticator app code at sign-in' : 'Password only'}
            </p>
            <p className="text-walnut text-xs">
              {mfaOn
                ? 'After your password, you enter the 6-digit code from your authenticator app.'
                : 'You sign in with your password alone. Turn two-factor on to also ask for a code.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {mfaOn ? (
              <Button
                variant="outline"
                size="sm"
                disabled={isLoading || !admin}
                onClick={() => setDialog('disable')}
              >
                Turn off two-factor
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                disabled={isLoading || !admin}
                onClick={() => setDialog('enable')}
              >
                Turn on two-factor
              </Button>
            )}
            <Link href="/forgot-password">
              <Button variant="espresso" size="sm">
                Reset password
              </Button>
            </Link>
          </div>
        </div>

        {!mfaOn && !isLoading ? (
          <div className="p-5">
            <div
              role="note"
              className="bg-status-warning-bg text-status-warning-ink flex gap-2 rounded-md p-3 text-xs"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Anyone who learns your password can open the admin panel, which shows customer
                names, phone numbers and addresses. Turn two-factor on if this account is shared or
                used on other computers.
              </p>
            </div>
          </div>
        ) : null}

        {mfaOn ? (
          <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-espresso inline-flex items-center gap-2 text-sm font-medium">
                <MonitorSmartphone className="text-amber h-4 w-4" aria-hidden="true" />
                Remembered devices: <span className="tabular-nums">{deviceCount}</span>
              </p>
              <p className="text-walnut text-xs">
                Browsers where you ticked “Remember this device” skip the code for 30 days.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={deviceCount === 0 || isForgetting}
              onClick={() => void forgetDevices()}
            >
              {isForgetting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              Forget remembered devices
            </Button>
          </div>
        ) : null}
      </div>

      {dialog === 'disable' && admin ? (
        <DisableTwoFactorDialog
          isPreviewMode={isPreviewMode}
          onClose={() => setDialog(null)}
          onDone={(next) => {
            applyAdmin(next);
            setDialog(null);
          }}
        />
      ) : null}
      {dialog === 'enable' && admin ? (
        <EnableTwoFactorDialog
          isPreviewMode={isPreviewMode}
          onClose={() => setDialog(null)}
          onDone={(next) => {
            applyAdmin(next);
            setDialog(null);
          }}
        />
      ) : null}
    </section>
  );
}

interface DialogProps {
  isPreviewMode: boolean;
  onClose: () => void;
  onDone: (admin: AdminSessionUser) => void;
}

function DisableTwoFactorDialog({
  isPreviewMode,
  onClose,
  onDone,
}: DialogProps): React.JSX.Element {
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const formId = 'disable-two-factor-form';

  const submit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const parsed = AdminMfaDisableSchema.safeParse({ password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter your current password');
      return;
    }
    if (isPreviewMode) {
      toast.info('Connect the API to change two-factor.');
      return;
    }
    setError(undefined);
    setIsSubmitting(true);
    try {
      const { admin } = await disableAdminMfa(parsed.data);
      toast.success('Two-factor is off. You will sign in with your password only.');
      onDone(admin);
    } catch (err) {
      setError(errorMessage(err, 'Could not turn two-factor off.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      title="Turn off two-factor"
      description="You will sign in with your password only. Remembered devices are forgotten."
      onClose={onClose}
      locked={isSubmitting}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="danger" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Turn off
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} noValidate className="space-y-3">
        <AdminPasswordInput
          id="disable-two-factor-password"
          label="Current password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={error}
        />
      </form>
    </Modal>
  );
}

function EnableTwoFactorDialog({ isPreviewMode, onClose, onDone }: DialogProps): React.JSX.Element {
  const [setup, setSetup] = React.useState<AdminMfaEnrollmentPayload | null>(null);
  const [setupError, setSetupError] = React.useState<string | null>(null);
  const [retry, setRetry] = React.useState(0);
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const formId = 'enable-two-factor-form';

  React.useEffect(() => {
    if (isPreviewMode) {
      setSetup({
        secret: 'JBSWY3DPEHPK3PXP',
        manualSetupCode: 'JBSW-Y3DP-EHPK-3PXP',
        otpauthUri:
          'otpauth://totp/Ruvlora%20Admin:preview%40ruvlora.com?secret=JBSWY3DPEHPK3PXP&issuer=Ruvlora%20Admin',
        issuer: 'Ruvlora Admin',
        accountEmail: 'preview@ruvlora.com',
      });
      return;
    }
    let cancelled = false;
    setSetupError(null);
    setupAdminMfa()
      .then((payload) => {
        if (!cancelled) setSetup(payload);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setSetupError(errorMessage(err, 'Could not start the authenticator setup.'));
      });
    return () => {
      cancelled = true;
    };
  }, [isPreviewMode, retry]);

  const submit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const parsed = TotpCodeSchema.safeParse({ code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter the 6-digit verification code');
      return;
    }
    if (isPreviewMode) {
      toast.info('Connect the API to change two-factor.');
      return;
    }
    setError(undefined);
    setIsSubmitting(true);
    try {
      const { admin } = await enableAdminMfa(parsed.data);
      toast.success('Two-factor is on. Each sign-in will ask for a code.');
      onDone(admin);
    } catch (err) {
      setError(errorMessage(err, 'Could not turn two-factor on.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      title="Turn on two-factor"
      description="Scan the QR code with Google Authenticator, Microsoft Authenticator, 1Password or Authy, then enter the 6-digit code it shows."
      onClose={onClose}
      locked={isSubmitting}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="primary" disabled={isSubmitting || !setup}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Turn on
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
        <div className="border-strong bg-elevated flex flex-col items-center gap-3 rounded-md border p-4 sm:flex-row">
          <div className="border-ledger shrink-0 rounded-sm border bg-white p-2">
            {setup ? (
              <QRCodeSVG
                value={setup.otpauthUri}
                size={160}
                level="M"
                marginSize={2}
                bgColor="#FFFFFF"
                fgColor="#26150E"
                role="img"
                aria-label="Authenticator setup QR code"
                className="h-[160px] w-[160px]"
              />
            ) : (
              <div
                role="status"
                aria-live="polite"
                className="text-muted flex h-[160px] w-[160px] flex-col items-center justify-center gap-2 px-2 text-center text-xs"
              >
                {setupError ? (
                  <>
                    <span className="text-status-danger-ink">{setupError}</span>
                    <Button variant="outline" size="sm" onClick={() => setRetry((n) => n + 1)}>
                      Try again
                    </Button>
                  </>
                ) : (
                  'Generating QR…'
                )}
              </div>
            )}
          </div>
          <div className="w-full min-w-0 space-y-1.5 text-left">
            <p className="text-muted text-xs font-medium">Can’t scan? Type this key instead</p>
            <p className="border-ledger bg-linen text-espresso rounded-sm border px-2.5 py-1.5 font-mono text-xs font-semibold break-all">
              {setup?.manualSetupCode ?? '—'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-espresso text-sm font-medium">Code from the app</p>
          <TotpInput
            value={code}
            onChange={setCode}
            error={error}
            disabled={!setup || isSubmitting}
            idPrefix="enable-two-factor-digit"
          />
        </div>
      </form>
    </Modal>
  );
}
