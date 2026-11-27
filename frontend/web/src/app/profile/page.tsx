import type * as React from 'react';
import type { Metadata } from 'next';
import { StorefrontHeader } from '@/components/layout/header';
import { MenuNavBar } from '@/components/layout/menu-nav-bar';
import { StorefrontFooter } from '@/components/layout/footer';
import { ProfileForm } from '@/components/auth/profile-form';

export const metadata: Metadata = {
  title: 'My Profile',
  description:
    'Manage your Ruvlora customer profile, delivery contact phone, and session security.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CustomerProfilePage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--color-surface-background)] text-[var(--color-ink-primary)]">
      <StorefrontHeader />
      <MenuNavBar activeId="" />
      <main className="font-manrope w-full min-w-0 flex-1 bg-[var(--color-surface-subtle)] px-4 py-6 sm:px-6 sm:py-8 md:px-8 lg:px-12 lg:py-10 xl:px-20">
        <div className="mx-auto w-full max-w-[1040px] min-w-0 [--font-sans:var(--font-manrope)] [--font-serif:var(--font-manrope)]">
          <header className="mb-6 border-b border-[var(--color-border-hairline)] pb-5">
            <p className="text-xs font-medium tracking-[0.14em] text-[var(--color-ink-secondary)] uppercase">
              Customer Account
            </p>
            <h1 className="mt-1.5 text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-[var(--color-ink-brand)] sm:text-[32px]">
              My Profile
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-ink-secondary)]">
              Update your name and Cash-on-Delivery contact phone, or manage your active sessions.
            </p>
          </header>

          <ProfileForm />
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
