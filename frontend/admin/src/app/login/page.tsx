import type * as React from 'react';
import type { Metadata } from 'next';
import { AdminAuthShell } from '@/components/auth/admin-auth-shell';
import { AdminLoginForm } from '@/components/auth/admin-login-form';

export const metadata: Metadata = {
  title: 'Admin Sign In',
  description: 'Sign in to the Ruvlora COD Operations Desk.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;

  return (
    <AdminAuthShell
      title="Operations Desk Sign In"
      subtitle="Verify your invited staff credentials before completing mandatory 6-digit TOTP MFA."
      stepBadge="STEP 1 OF 2 · CREDENTIALS"
    >
      <AdminLoginForm nextPath={params.next} />
    </AdminAuthShell>
  );
}
