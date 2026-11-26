import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminLoginSchema, TotpCodeSchema } from '@ruvlora/shared';
import { AdminAuthShell } from '@/components/auth/admin-auth-shell';
import { AdminLoginForm } from '@/components/auth/admin-login-form';
import { AdminMfaForm } from '@/components/auth/admin-mfa-form';
import { applyTotpPaste, parseTotpDigits } from '@/components/auth/totp-input';

describe('Admin /login and /login/mfa UI (Task A3a)', () => {
  it('renders /login shell and form without any public signup links', () => {
    const html = renderToStaticMarkup(
      <AdminAuthShell
        title="Operations Desk Sign In"
        subtitle="Verify your invited staff credentials."
        stepBadge="STEP 1 OF 2 · CREDENTIALS"
      >
        <AdminLoginForm nextPath="/orders" />
      </AdminAuthShell>,
    );

    expect(html).toContain('/logo/ruvlora-logo-primary.svg');
    expect(html).toContain('OPS DESK');
    expect(html).toContain('id="admin-login-email"');
    expect(html).toContain('id="admin-login-password"');
    expect(html).toContain('aria-label="Show password"');
    expect(html).toContain('Remember this device (7 days)');
    expect(html).toContain('id="admin-login-remember-me"');
    expect(html).toContain('data-turnstile-slot="true"');
    expect(html).toContain('href="/forgot-password"');
    expect(html).toContain('Authorized Ruvlora personnel only. Accounts are provisioned by Owner.');

    // No-signup invariant
    expect(html).not.toContain('/register');
    expect(html.toLowerCase()).not.toContain('create an account');
    expect(html.toLowerCase()).not.toContain('sign up');
  });

  it('validates AdminLoginSchema credentials and rememberMe flag', () => {
    const invalid = AdminLoginSchema.safeParse({
      email: 'not-an-email',
      password: '',
      rememberMe: false,
    });
    expect(invalid.success).toBe(false);

    const valid = AdminLoginSchema.safeParse({
      email: ' Owner@Ruvlora.com ',
      password: 'StrongAdminPassword!2026',
      rememberMe: true,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe('owner@ruvlora.com');
      expect(valid.data.rememberMe).toBe(true);
    }
  });

  it('renders 6-digit TOTP verification mode and QR enrollment mode', () => {
    const verifyHtml = renderToStaticMarkup(
      <AdminMfaForm initialMode="verify" nextPath="/orders/queue" />,
    );
    for (let i = 1; i <= 6; i += 1) {
      expect(verifyHtml).toContain(`aria-label="Digit ${i} of 6"`);
    }
    expect(verifyHtml).toContain('Verify &amp; enter Operations Desk');
    expect(verifyHtml).toContain('First-time login? Enroll authenticator app');

    const enrollHtml = renderToStaticMarkup(<AdminMfaForm initialMode="enroll" />);
    expect(enrollHtml).toContain('role="img"');
    expect(enrollHtml).toContain('aria-label="TOTP authenticator setup QR code"');
    expect(enrollHtml).toContain('XXXX-XXXX-XXXX-XXXX');
    expect(enrollHtml).toContain('Copy setup key');
    expect(enrollHtml).toContain('Confirm enrollment &amp; sign in');
  });

  it('handles 6-digit TOTP parsing, paste behavior, and TotpCodeSchema validation', () => {
    expect(parseTotpDigits('12a34b5678')).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(parseTotpDigits('42')).toEqual(['4', '2', '', '', '', '']);

    const fullPaste = applyTotpPaste(['', '', '', '', '', ''], '123 456', 2);
    expect(fullPaste.digits).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(fullPaste.nextFocusIndex).toBe(5);

    const partialPaste = applyTotpPaste(['9', '', '', '', '', ''], '87x', 1);
    expect(partialPaste.digits).toEqual(['9', '8', '7', '', '', '']);
    expect(partialPaste.nextFocusIndex).toBe(3);

    expect(TotpCodeSchema.safeParse({ code: '123456' }).success).toBe(true);
    expect(TotpCodeSchema.safeParse({ code: '12345' }).success).toBe(false);
    expect(TotpCodeSchema.safeParse({ code: '12a456' }).success).toBe(false);
  });
});
