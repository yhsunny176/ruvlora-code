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
    expect(html).toContain('Keep me signed in (7 days)');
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

  it('offers "Remember this device for 30 days" on the code step, unticked by default', () => {
    const html = renderToStaticMarkup(<AdminMfaForm initialMode="verify" nextPath="/orders" />);
    expect(html).toContain('id="admin-mfa-remember-device"');
    expect(html).toContain('Remember this device for 30 days');
    expect(html).not.toMatch(/id="admin-mfa-remember-device"[^>]*checked/);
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

    const liveQrHtml = renderToStaticMarkup(
      <AdminMfaForm
        initialMode="enroll"
        manualSetupCode="JBSW-Y3DP-EHPK-3PXP"
        otpauthUri="otpauth://totp/Ruvlora%20Admin:owner%40ruvlora.com?secret=JBSWY3DPEHPK3PXP&issuer=Ruvlora%20Admin&algorithm=SHA1&digits=6&period=30"
      />,
    );
    expect(liveQrHtml).toContain('role="img"');
    expect(liveQrHtml).toContain('aria-label="TOTP authenticator setup QR code"');
    expect(liveQrHtml).toContain('<path');
    expect(liveQrHtml).not.toContain('viewBox="0 0 84 84"');
    expect(liveQrHtml).toContain('JBSW-Y3DP-EHPK-3PXP');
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
