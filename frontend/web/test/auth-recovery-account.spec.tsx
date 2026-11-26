import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import CustomerAccountPage from '@/app/account/page';
import { StorefrontHeader } from '@/components/layout/header';

describe('Storefront /forgot-password, /reset-password, /account & Header link', () => {
  it('renders forgot password form with Turnstile slot', () => {
    const html = renderToStaticMarkup(<ForgotPasswordForm />);

    expect(html).toContain('id="forgot-email"');
    expect(html).toContain('data-turnstile-slot="true"');
    expect(html).toContain('Send reset link');
  });

  it('renders missing-token error and valid token reset password form', () => {
    const invalidHtml = renderToStaticMarkup(<ResetPasswordForm />);
    expect(invalidHtml).toContain('missing, invalid, or expired');
    expect(invalidHtml).toContain('href="/forgot-password"');

    const validHtml = renderToStaticMarkup(<ResetPasswordForm token={'b'.repeat(32)} />);
    expect(validHtml).toContain('id="reset-password"');
    expect(validHtml).toContain('id="reset-confirm-password"');
    expect(validHtml).toContain('Password strength');
    expect(validHtml).toContain('Update password');
  });

  it('renders customer account page and header /login link', () => {
    const accountHtml = renderToStaticMarkup(<CustomerAccountPage />);
    expect(accountHtml).toContain('Your Account');
    expect(accountHtml).toContain('Email Verification');
    expect(accountHtml).toContain('Coming soon');
    expect(accountHtml).toContain('Sign out all devices');

    const headerHtml = renderToStaticMarkup(<StorefrontHeader />);
    expect(headerHtml).toContain('href="/login"');
    expect(headerHtml).toContain('aria-label="Customer account"');
  });
});
