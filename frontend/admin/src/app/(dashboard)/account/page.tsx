import type * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdminSessionActions } from '@/components/auth/admin-logout-controls';
import {
  AdminAccountIdentity,
  AdminTwoFactorSettings,
} from '@/components/auth/admin-two-factor-settings';

export const metadata: Metadata = {
  title: 'Account & sign-in security',
  description: 'Your admin account, two-factor sign-in and session controls.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminAccountPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-ledger bg-paper border-b px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex w-full max-w-[880px] flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-espresso text-xl font-semibold tracking-tight">
              Account &amp; Session Security
            </h1>
            <p className="text-walnut mt-0.5 text-xs">
              Your account, two-factor sign-in and signed-in devices.
            </p>
          </div>

          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[880px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <AdminAccountIdentity />

        <AdminTwoFactorSettings />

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
              phone or desk workstation is lost or shared. It also forgets every remembered device.
            </p>
            <AdminSessionActions />
          </div>
        </section>
      </main>
    </div>
  );
}
