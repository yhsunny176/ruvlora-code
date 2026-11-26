import type * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your Ruvlora customer account.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function CustomerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;

  return (
    <AuthShell
      title="Sign in"
      subtitle="Access your saved fragrances, delivery addresses, and Cash-on-Delivery order history."
      footer={
        <p>
          New to Ruvlora?{' '}
          <Link
            href="/register"
            className="font-medium text-[var(--color-ink-brand)] underline underline-offset-4 hover:opacity-80"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <LoginForm nextPath={params.next} />
    </AuthShell>
  );
}
