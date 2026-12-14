import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { RegisterForm } from '@/components/auth/register-form';
import {
  VerifyEmailCard,
  clearVerifyEmailPromiseCache,
  verifyCustomerEmailOnce,
} from '@/components/auth/verify-email-card';

describe('Storefront /register & /verify-email UI', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    clearVerifyEmailPromiseCache();
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('deduplicates single-use email verification calls across React Strict Mode double-mounts', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ verified: true, message: 'Your email address has been verified.' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const token = 'single_use_verify_token_1234567890';
    const [first, second] = await Promise.all([
      verifyCustomerEmailOnce(token),
      verifyCustomerEmailOnce(token),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first).toEqual({ verified: true, message: 'Your email address has been verified.' });
    expect(second).toEqual(first);
  });

  it('renders required name, phone, email and passwords with red marks, and password strength meter', () => {
    const html = renderToStaticMarkup(<RegisterForm />);

    expect(html).toContain('id="register-full-name"');
    expect(html).toContain('id="register-email"');
    expect(html).toContain('type="email"');
    expect(html).toContain('id="register-phone"');
    expect(html).toContain('inputMode="tel"');
    expect(html).not.toContain('Optional');
    expect(html).toMatch(/id="register-phone"[^>]*required/);
    expect(html.match(/text-badge-discount">\*</g)).toHaveLength(5);
    expect(html).toContain('Password strength');
    expect(html).toContain('id="register-terms"');
    expect(html).toContain('Create account');
  });

  it('renders check-inbox, token-ready, and expired states on /verify-email', () => {
    const inboxHtml = renderToStaticMarkup(<VerifyEmailCard email="sani@example.com" />);
    expect(inboxHtml).toContain('Check your inbox');
    expect(inboxHtml).toContain('sani@example.com');
    expect(inboxHtml).toContain('Resend verification email');

    const tokenHtml = renderToStaticMarkup(<VerifyEmailCard token={'a'.repeat(32)} />);
    expect(tokenHtml).toContain('Email verification ready');
    expect(tokenHtml).toContain('href="/login"');

    const expiredHtml = renderToStaticMarkup(<VerifyEmailCard status="expired" />);
    expect(expiredHtml).toContain('invalid or has expired');
    expect(expiredHtml).toContain('Resend verification email');
  });
});
