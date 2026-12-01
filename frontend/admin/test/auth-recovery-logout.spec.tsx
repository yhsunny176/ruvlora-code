import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminResetPasswordSchema } from '@ruvlora/shared';
import { AdminForgotPasswordForm } from '@/components/auth/admin-forgot-password-form';
import { AdminResetPasswordForm } from '@/components/auth/admin-reset-password-form';
import { AdminDashboardShell } from '@/components/layout/admin-sidebar';
import { AdminQueryProvider } from '@/lib/query-client';
import AdminAccountPage from '@/app/(dashboard)/account/page';
import AdminShellOverviewPage from '@/app/(dashboard)/page';

describe('Admin /forgot-password, /reset-password, /account & Logout UI (Task A3b)', () => {
  it('renders forgot-password form with Turnstile slot and enumeration-safe copy', () => {
    const html = renderToStaticMarkup(<AdminForgotPasswordForm />);

    expect(html).toContain('id="admin-forgot-email"');
    expect(html).toContain('data-turnstile-slot="true"');
    expect(html).toContain('Send reset instructions');
    expect(html).toContain('confirmation is identical');
  });

  it('renders invalid-token state and valid-token reset form with 12+ char policy', () => {
    const missingTokenHtml = renderToStaticMarkup(<AdminResetPasswordForm />);
    expect(missingTokenHtml).toContain('Reset link missing, invalid, or expired');
    expect(missingTokenHtml).toContain('href="/forgot-password"');

    const validTokenHtml = renderToStaticMarkup(<AdminResetPasswordForm token={'a'.repeat(32)} />);
    expect(validTokenHtml).toContain('id="admin-reset-password"');
    expect(validTokenHtml).toContain('id="admin-reset-confirm-password"');
    expect(validTokenHtml).toContain('12+ characters');
    expect(validTokenHtml).toContain('Uppercase (A-Z)');
    expect(validTokenHtml).toContain('Update admin password');
  });

  it('enforces 12+ char uppercase/lowercase/digit/symbol AdminResetPasswordSchema', () => {
    const shortWeak = AdminResetPasswordSchema.safeParse({
      token: 't'.repeat(32),
      password: 'Password1!',
      confirmPassword: 'Password1!',
    });
    expect(shortWeak.success).toBe(false);

    const missingSymbol = AdminResetPasswordSchema.safeParse({
      token: 't'.repeat(32),
      password: 'Password12345',
      confirmPassword: 'Password12345',
    });
    expect(missingSymbol.success).toBe(false);

    const strongValid = AdminResetPasswordSchema.safeParse({
      token: 't'.repeat(32),
      password: 'RuvloraAdmin#2026',
      confirmPassword: 'RuvloraAdmin#2026',
    });
    expect(strongValid.success).toBe(true);
  });

  it('renders /account page with role, two-factor controls and global sign-out controls', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <AdminAccountPage />
      </AdminQueryProvider>,
    );

    expect(html).toContain('Account &amp; Session Security');
    expect(html).toContain('Your account');
    expect(html).toContain('Owner');
    expect(html).toContain('Two-factor sign-in');
    expect(html).toContain('Turn off two-factor');
    expect(html).toContain('Remembered devices');
    expect(html).toContain('href="/forgot-password"');
    expect(html).toContain('Sign out');
    expect(html).toContain('Sign out all devices');
  });

  it('renders Sign out control on Admin Dashboard sidebar and mobile header', () => {
    const html = renderToStaticMarkup(
      <AdminQueryProvider>
        <AdminDashboardShell>
          <AdminShellOverviewPage />
        </AdminDashboardShell>
      </AdminQueryProvider>,
    );

    expect(html).toContain('Ruvlora Owner');
    expect(html).toContain('href="/account"');
    expect(html).toContain('LOGOUT');
  });
});
