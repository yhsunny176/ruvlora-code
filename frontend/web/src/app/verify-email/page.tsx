import type * as React from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { VerifyEmailCard } from '@/components/auth/verify-email-card';

export const metadata: Metadata = {
  title: 'Verify Email',
  description: 'Verify your Ruvlora email address before signing in.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email?: string; status?: string }>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;

  return (
    <AuthShell
      title="Email verification"
      subtitle="Verify your email address to activate your Ruvlora account."
    >
      <VerifyEmailCard token={params.token} email={params.email} status={params.status} />
    </AuthShell>
  );
}
