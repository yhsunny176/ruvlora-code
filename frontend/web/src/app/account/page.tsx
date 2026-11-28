import type * as React from 'react';
import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { AccountSessionCard } from '@/components/auth/account-session-card';

export const metadata: Metadata = {
  title: 'Customer Account',
  description: 'Manage your Ruvlora customer session and account security.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CustomerAccountPage(): React.JSX.Element {
  return (
    <AuthShell
      title="Your Account"
      subtitle="Manage your verified email, Cash-on-Delivery contact details, and active sessions."
    >
      <AccountSessionCard />
    </AuthShell>
  );
}
