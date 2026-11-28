import type * as React from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export const metadata: Metadata = {
  title: 'Reset Password',
  description: 'Choose a new password for your Ruvlora customer account.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;

  return (
    <AuthShell
      title="Set new password"
      subtitle="Create a strong password for your Ruvlora account."
    >
      <ResetPasswordForm token={params.token} />
    </AuthShell>
  );
}
