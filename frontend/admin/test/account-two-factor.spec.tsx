import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { AdminQueryProvider } from '@/lib/query-client';
import type { AdminSessionUser } from '@/lib/auth-client';

const session = vi.hoisted(() => ({
  admin: null as AdminSessionUser | null,
}));

vi.mock('@/lib/use-admin-session', () => ({
  useAdminSession: () => ({
    admin: session.admin,
    role: session.admin?.role ?? 'staff',
    isLoading: false,
    isReadOnly: false,
    isPreviewMode: false,
  }),
}));

const { AdminTwoFactorSettings } = await import('@/components/auth/admin-two-factor-settings');

function render(admin: AdminSessionUser): string {
  session.admin = admin;
  return renderToStaticMarkup(
    <AdminQueryProvider>
      <AdminTwoFactorSettings />
    </AdminQueryProvider>,
  );
}

const BASE: AdminSessionUser = {
  id: 'a1',
  email: 'manager@ruvlora.com',
  fullName: 'Shop Manager',
  role: 'manager',
  mfaVerified: true,
  mfaEnabled: true,
  mfaEnrolledAt: '2026-11-01T00:00:00.000Z',
  trustedDeviceCount: 2,
};

describe('Account page: two-factor sign-in', () => {
  it('shows On, the remembered-device count and a way to turn it off', () => {
    const html = render(BASE);
    expect(html).toContain('>On<');
    expect(html).toContain('Turn off two-factor');
    expect(html).toContain('Forget remembered devices');
    expect(html).toMatch(/Remembered devices: <span[^>]*>2<\/span>/);
    expect(html).not.toContain('Turn on two-factor');
  });

  it('shows Off with a warning and a way to turn it on', () => {
    const html = render({
      ...BASE,
      mfaEnabled: false,
      mfaVerified: false,
      mfaEnrolledAt: null,
      trustedDeviceCount: 0,
    });
    expect(html).toContain('>Off<');
    expect(html).toContain('Turn on two-factor');
    expect(html).toContain('role="note"');
    expect(html).toContain('Password only');
    expect(html).not.toContain('Forget remembered devices');
  });

  it('treats an older API without mfaEnabled as two-factor on', () => {
    const { mfaEnabled: _omit, ...legacy } = BASE;
    void _omit;
    expect(render(legacy)).toContain('Turn off two-factor');
  });
});
