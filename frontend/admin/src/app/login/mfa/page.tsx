import type * as React from 'react';
import type { Metadata } from 'next';
import { AdminAuthShell } from '@/components/auth/admin-auth-shell';
import { AdminMfaForm } from '@/components/auth/admin-mfa-form';

export const metadata: Metadata = {
  title: 'Two-Factor Verification',
  description: 'Verify or enroll your 6-digit TOTP authenticator for Ruvlora Operations Desk.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminMfaPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;
  const initialMode = params.mode === 'enroll' ? 'enroll' : 'verify';

  return (
    <AdminAuthShell
      title="Two-Factor Verification"
      subtitle="Mandatory 6-digit TOTP protection for COD order verification, inventory, and store settings."
      stepBadge="STEP 2 OF 2 · TOTP MFA"
    >
      <AdminMfaForm initialMode={initialMode} nextPath={params.next} />
    </AdminAuthShell>
  );
}
