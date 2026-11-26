import type * as React from 'react';
import type { Metadata } from 'next';
import { AdminAuthShell } from '@/components/auth/admin-auth-shell';
import { AdminForgotPasswordForm } from '@/components/auth/admin-forgot-password-form';

export const metadata: Metadata = {
  title: 'Reset Admin Password',
  description: 'Request a password reset link for your Ruvlora Operations Desk account.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminForgotPasswordPage(): React.JSX.Element {
  return (
    <AdminAuthShell
      title="Forgot Admin Password"
      subtitle="Request a single-use 30-minute recovery link for your invited Ruvlora admin email."
      stepBadge="RECOVERY"
      backHref="/login"
      backLabel="Back to sign in"
    >
      <AdminForgotPasswordForm />
    </AdminAuthShell>
  );
}
