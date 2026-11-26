import type * as React from 'react';
import type { Metadata } from 'next';
import { AdminAuthShell } from '@/components/auth/admin-auth-shell';
import { AdminResetPasswordForm } from '@/components/auth/admin-reset-password-form';

export const metadata: Metadata = {
  title: 'Set New Admin Password',
  description: 'Choose a 12+ character password for your Ruvlora Operations Desk account.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;

  return (
    <AdminAuthShell
      title="Set New Admin Password"
      subtitle="Create a strong 12+ character password meeting Operations Desk security standards."
      stepBadge="PASSWORD RESET"
      backHref="/login"
      backLabel="Back to sign in"
    >
      <AdminResetPasswordForm token={params.token} />
    </AdminAuthShell>
  );
}
