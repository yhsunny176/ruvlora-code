import type * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AdminSessionActions } from '@/components/auth/admin-logout-controls';

export const metadata: Metadata = {
  title: 'Admin Account & MFA',
  description: 'Review Operations Desk role, TOTP MFA status, and active session controls.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminAccountPage(): React.JSX.Element {
  return (
    <div className="bg-canvas text-espresso min-h-screen">
      <header className="border-ledger bg-paper border-b px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex w-full max-w-[880px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="inline-flex items-center gap-2">
              <img
                src="/logo/ruvlora-logo-primary.svg"
                alt="Ruvlora"
                width={136}
                height={29}
                className="h-7 w-auto"
              />
            </Link>
            <Badge variant="code">OPS DESK</Badge>
          </div>

          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Operations Desk</span>
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[880px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-espresso text-xl font-semibold tracking-tight">
              Account &amp; Session Security
            </h1>
            <p className="text-walnut mt-1 text-sm">
              Read-only staff identity, TOTP two-factor enrollment, and device session revocation.
            </p>
          </div>
          <Badge variant="neutral">Synthetic preview data</Badge>
        </div>

        {/* Profile & Role Summary */}
        <section
          aria-label="Admin profile details"
          className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border"
        >
          <div className="border-ledger bg-linen flex items-center justify-between border-b px-5 py-3">
            <h2 className="text-espresso inline-flex items-center gap-2 text-sm font-semibold">
              <UserCheck className="text-amber h-4 w-4" aria-hidden="true" />
              Personnel Identity (Read-Only)
            </h2>
            <Badge variant="confirmed">Owner</Badge>
          </div>

          <dl className="divide-ledger grid grid-cols-1 divide-y text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <dt className="text-muted text-xs font-medium">Staff Name</dt>
              <dd className="text-espresso mt-1 font-semibold">Ruvlora Owner</dd>
            </div>
            <div className="p-4">
              <dt className="text-muted text-xs font-medium">Email Address</dt>
              <dd className="text-espresso mt-1 font-mono text-xs font-medium">
                owner@ruvlora.com
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-muted text-xs font-medium">Session Policy</dt>
              <dd className="text-espresso mt-1 font-mono text-xs font-medium">
                12h idle / 7d max
              </dd>
            </div>
          </dl>
        </section>

        {/* MFA & Credentials */}
        <section
          aria-label="Two-factor authentication and password controls"
          className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border"
        >
          <div className="border-ledger bg-linen flex items-center justify-between border-b px-5 py-3">
            <h2 className="text-espresso inline-flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="text-status-success-ink h-4 w-4" aria-hidden="true" />
              Mandatory TOTP MFA &amp; Password
            </h2>
            <Badge variant="confirmed">TOTP MFA Verified</Badge>
          </div>

          <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-espresso text-sm font-medium">
                6-digit Authenticator Protection Active
              </p>
              <p className="text-walnut text-xs">
                Re-enroll a new authenticator QR secret if you switch phones or reset your 12+
                character admin password.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link href="/login/mfa?mode=enroll">
                <Button variant="outline" size="sm">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Re-enroll Authenticator</span>
                </Button>
              </Link>
              <Link href="/forgot-password">
                <Button variant="espresso" size="sm">
                  Reset Password
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Active Sessions & Sign Out */}
        <section
          aria-label="Active session controls"
          className="border-strong bg-paper shadow-sheet overflow-hidden rounded-lg border"
        >
          <div className="border-ledger bg-linen border-b px-5 py-3">
            <h2 className="text-espresso text-sm font-semibold">Session Revocation</h2>
          </div>

          <div className="space-y-4 p-5">
            <p className="text-walnut text-xs leading-relaxed">
              Signing out immediately clears your HttpOnly Operations Desk cookies on this browser.
              Use <strong className="text-espresso font-semibold">Sign out all devices</strong> if a
              phone or desk workstation is lost or shared.
            </p>
            <AdminSessionActions />
          </div>
        </section>
      </main>
    </div>
  );
}
