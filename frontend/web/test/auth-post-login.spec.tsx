import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { DEFAULT_POST_LOGIN_PATH, resolvePostLoginRedirect } from '@/components/auth/login-form';
import { AccountMenu, getFirstName } from '@/components/layout/account-menu';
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

describe('Post-login Storefront redirect & header account menu (Task A5d)', () => {
  it('defaults the post-login destination to the Storefront homepage', () => {
    expect(DEFAULT_POST_LOGIN_PATH).toBe('/');
    expect(resolvePostLoginRedirect(undefined)).toBe('/');
    expect(resolvePostLoginRedirect('')).toBe('/');
  });

  it('honors safe explicit ?next= paths and rejects open-redirect payloads', () => {
    expect(resolvePostLoginRedirect('/profile')).toBe('/profile');
    expect(resolvePostLoginRedirect('/shop?q=oud')).toBe('/shop?q=oud');
    expect(resolvePostLoginRedirect('//evil.com')).toBe('/');
    expect(resolvePostLoginRedirect('https://evil.com/phish')).toBe('/');
    expect(resolvePostLoginRedirect('/\\evil.com')).toBe('/');
  });

  it('shows the signed-in customer name in the header with an account menu trigger', () => {
    const html = renderToStaticMarkup(withAuth(<StorefrontHeader cartItemCount={3} />));

    expect(html).toContain('aria-label="Customer account: Nusrat Jahan"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('>Nusrat</span>');
    expect(html).not.toContain('href="/login"');
  });

  it('renders /profile and Sign out shortcuts inside the open account menu', () => {
    const html = renderToStaticMarkup(withAuth(<AccountMenu defaultOpen />));

    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('href="/profile"');
    expect(html).toContain('My Profile');
    expect(html).toContain('href="/account/orders"');
    expect(html).toContain('My Orders');
    expect(html).toContain('Sign out');
    expect(html).toContain('nusrat@ruvlora.com');
    expect(html).toContain('min-h-11');
  });

  it('keeps guests on a direct /login link', () => {
    const html = renderToStaticMarkup(withAuth(<StorefrontHeader />, null));
    expect(html).toContain('href="/login"');
    expect(html).toContain('aria-label="Customer account"');
  });

  it('derives a first name for the compact header label', () => {
    expect(getFirstName('  Nusrat   Jahan ')).toBe('Nusrat');
    expect(getFirstName('   ')).toBe('Account');
  });
});
