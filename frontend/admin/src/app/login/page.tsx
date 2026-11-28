import type * as React from 'react';
import type { Metadata } from 'next';
import { AdminAuthShell } from '@/components/auth/admin-auth-shell';
import { AdminLoginForm } from '@/components/auth/admin-login-form';

export const metadata: Metadata = {
  title: 'Sign In',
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
    <AdminAuthShell title="Sign In">
      <AdminLoginForm nextPath={params.next} />
    </AdminAuthShell>
  );
}
