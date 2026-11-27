import { describe, expect, it } from 'vitest';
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

  it('renders /profile page shell with personal information form and security actions', () => {
    const html = renderToStaticMarkup(<CustomerProfilePage />);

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
});
