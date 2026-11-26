import type * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';

export const metadata: Metadata = {
  title: 'Forgot Password',
  description: 'Reset your Ruvlora customer account password.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ForgotPasswordPage(): React.JSX.Element {
  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your registered email address and we'll send a single-use reset link."
      footer={
        <p>
          Remembered your password?{' '}
          <Link
            href="/login"
            className="font-medium text-[var(--color-ink-brand)] underline underline-offset-4 hover:opacity-80"
          >
            Back to sign in
          </Link>
        </p>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
