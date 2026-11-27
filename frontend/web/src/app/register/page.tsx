import type * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create a Ruvlora customer account with verified email.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CustomerRegisterPage(): React.JSX.Element {
  return (
    <AuthShell
      title="Create Account"
      maxWidth="lg"
      footer={
        <p>
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-medium text-[var(--color-ink-brand)] underline underline-offset-4 transition-opacity hover:opacity-75"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
