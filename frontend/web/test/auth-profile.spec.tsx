import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import CustomerProfilePage, { metadata as profileMetadata } from '@/app/profile/page';
import { ProfileForm } from '@/components/auth/profile-form';
import { AccountMenu } from '@/components/layout/account-menu';
import { StorefrontHeader } from '@/components/layout/header';
import {
  StorefrontAuthContext,
  type StorefrontAuthContextValue,
} from '@/components/providers/auth-provider';
import type { CustomerSessionUser } from '@/lib/auth-client';

// The footer is an async server component (covered by footer.spec); static markup can't await it.
vi.mock('@/components/layout/footer', () => ({ StorefrontFooter: () => null }));

const signedInUser: CustomerSessionUser = {
  id: 'cust-1',
  email: 'nusrat@ruvlora.com',
  phone: '+8801712345678',
  fullName: 'Nusrat Jahan',
  role: 'customer',
  emailVerified: true,
  phoneVerified: false,
};

function withAuth(
  node: React.ReactNode,
  user: CustomerSessionUser | null = signedInUser,
): React.JSX.Element {
  const value: StorefrontAuthContextValue = {
    user,
    isLoading: false,
    isApiConfigured: true,
    setUser: () => {},
    refreshUser: async () => user,
    signOut: async () => {},
    signOutAllDevices: async () => {},
  };
  return <StorefrontAuthContext.Provider value={value}>{node}</StorefrontAuthContext.Provider>;
}

describe('Storefront /profile page & Header Account Menu (Task A5e)', () => {
  it('sets noindex, nofollow robots metadata on /profile', () => {
    expect(profileMetadata.title).toBe('My Profile');
    expect(profileMetadata.robots).toEqual({ index: false, follow: false });
  });

  it('renders /profile page shell with personal information form and security actions', async () => {
    const html = renderToStaticMarkup(await CustomerProfilePage());

    expect(html).toContain('My Profile');
    expect(html).toContain('Personal Information');
    expect(html).toContain('id="profile-full-name"');
    expect(html).toContain('id="profile-phone"');
    expect(html).toContain('Save changes');
    expect(html).toContain('Account Security');
    expect(html).toContain('href="/forgot-password"');
    expect(html).toContain('Reset password');
    expect(html).toContain('Sign out');
    expect(html).toContain('Sign out all devices');
  });

  it('pre-populates ProfileForm from useStorefrontAuth()', () => {
    const html = renderToStaticMarkup(withAuth(<ProfileForm />));

    expect(html).toContain('nusrat@ruvlora.com');
    expect(html).toContain('value="Nusrat Jahan"');
    expect(html).toContain('value="+8801712345678"');
    expect(html).toContain('Verified');
    expect(html).toContain('Save changes');
  });

  it('renders header account menu linking to /profile when signed in', () => {
    const closedHeaderHtml = renderToStaticMarkup(withAuth(<StorefrontHeader />));
    expect(closedHeaderHtml).toContain('aria-label="Customer account: Nusrat Jahan"');
    expect(closedHeaderHtml).toContain('>Nusrat</span>');
    expect(closedHeaderHtml).not.toContain('href="/login"');

    const openMenuHtml = renderToStaticMarkup(withAuth(<AccountMenu defaultOpen />));
    expect(openMenuHtml).toContain('href="/profile"');
    expect(openMenuHtml).toContain('My Profile');
    expect(openMenuHtml).toContain('Sign out');
  });

  it('enforces responsive 320px-1440px layout, zero horizontal overflow, and >= 44px touch targets (Task A5e-r)', async () => {
    const pageHtml = renderToStaticMarkup(withAuth(await CustomerProfilePage()));

    expect(pageHtml).toContain('overflow-x-clip');
    expect(pageHtml).toContain('grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]');
    expect(pageHtml).toContain('px-4 py-6 sm:px-6 sm:py-8 md:px-8 lg:px-12 lg:py-10 xl:px-20');
    expect(pageHtml).toContain('min-w-0');
    expect(pageHtml).toContain('break-all');
    expect(pageHtml).toContain('w-full cursor-pointer');
    expect(pageHtml).toContain('sm:w-auto');

    // Every input, Save CTA, Reset password link, Sign out button, and header AccountMenu meets >= 44px
    expect(pageHtml).toContain('border-input-border');
    expect(pageHtml).toContain('h-11 w-full rounded-[4px] border');
    expect(pageHtml).toContain('inline-flex h-11 w-full cursor-pointer');
    expect(pageHtml).toContain('inline-flex min-h-11 w-full');
    expect(pageHtml).toContain('h-11 min-w-11');

    const openMenuHtml = renderToStaticMarkup(withAuth(<AccountMenu defaultOpen />));
    expect(openMenuHtml).toContain('h-11 min-w-11');
    expect(openMenuHtml).toContain('min-h-11 w-full');
    expect(openMenuHtml).toContain('w-[min(16rem,calc(100vw-1.5rem))]');
  });

  it('uses Manrope font exclusively on /profile main content and ProfileForm', async () => {
    const pageHtml = renderToStaticMarkup(withAuth(await CustomerProfilePage()));
    const mainMatch = pageHtml.match(/<main[^>]*>[\s\S]*<\/main>/);

    expect(mainMatch).not.toBeNull();
    const mainHtml = mainMatch?.[0] ?? '';

    expect(mainHtml).toContain('font-manrope');
    expect(mainHtml).toContain('[--font-sans:var(--font-manrope)]');
    expect(mainHtml).toContain('[--font-serif:var(--font-manrope)]');
    expect(mainHtml).not.toMatch(/(?:^|[\s"'])font-serif(?:[\s"']|$)/);

    const formHtml = renderToStaticMarkup(withAuth(<ProfileForm />));
    expect(formHtml).not.toMatch(/(?:^|[\s"'])font-serif(?:[\s"']|$)/);
  });
});
