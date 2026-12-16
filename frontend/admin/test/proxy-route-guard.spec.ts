import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { evaluateAdminProxy } from '@/proxy';

function makeJwtWithClaims(claims: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${header}.${payload}.sig`;
}

describe('Admin Next.js Route Guard (proxy.ts)', () => {
  it('leaves client-demo mode working cleanly when NEXT_PUBLIC_API_URL is unset, while blocking /register', () => {
    const dashReq = new NextRequest('https://ruvlora-admin.vercel.app/');
    const dashRes = evaluateAdminProxy(dashReq, {
      apiUrlConfigured: false,
      nodeEnv: 'production',
    });
    expect(dashRes.status).toBe(200);

    const registerReq = new NextRequest('https://ruvlora-admin.vercel.app/register');
    const registerRes = evaluateAdminProxy(registerReq, {
      apiUrlConfigured: false,
      nodeEnv: 'production',
    });
    expect(registerRes.status).toBe(307);
    expect(registerRes.headers.get('location')).toBe('https://ruvlora-admin.vercel.app/login');
  });

  it('serves the favicon to logged-out visitors instead of redirecting it to /login', () => {
    const res = evaluateAdminProxy(
      new NextRequest('https://ruvlora-admin.vercel.app/favicon.svg'),
      {
        apiUrlConfigured: true,
        nodeEnv: 'production',
      },
    );
    expect(res.headers.get('location')).toBeNull();
  });

  it('redirects unauthenticated dashboard visits to /login?next=... and pending MFA sessions to /login/mfa', () => {
    const guestReq = new NextRequest('https://ruvlora-admin.vercel.app/orders?status=pending');
    const guestRes = evaluateAdminProxy(guestReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(guestRes.status).toBe(307);
    expect(guestRes.headers.get('location')).toBe(
      'https://ruvlora-admin.vercel.app/login?next=%2Forders%3Fstatus%3Dpending',
    );

    const pendingMfaReq = new NextRequest('https://ruvlora-admin.vercel.app/', {
      headers: { cookie: '__Host-ruvlora_admin_mfa=pending-challenge-token' },
    });
    const pendingMfaRes = evaluateAdminProxy(pendingMfaReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(pendingMfaRes.status).toBe(307);
    expect(pendingMfaRes.headers.get('location')).toBe(
      'https://ruvlora-admin.vercel.app/login/mfa?next=%2F',
    );
  });

  it('blocks aal1 or web customer tokens on protected admin routes and allows verified aal2 admin cookies', () => {
    const aal1Token = makeJwtWithClaims({
      sub: 'admin-1',
      app_scope: 'admin',
      role: 'owner',
      aal: 'aal1',
      exp: Math.floor(Date.now() / 1000) + 900,
    });
    const aal1Req = new NextRequest('https://ruvlora-admin.vercel.app/', {
      headers: { cookie: `__Host-ruvlora_admin_at=${aal1Token}` },
    });
    const aal1Res = evaluateAdminProxy(aal1Req, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(aal1Res.status).toBe(307);
    expect(aal1Res.headers.get('location')).toContain('/login/mfa');

    const aal2Token = makeJwtWithClaims({
      sub: 'admin-1',
      app_scope: 'admin',
      role: 'owner',
      aal: 'aal2',
      exp: Math.floor(Date.now() / 1000) + 900,
    });
    const aal2Req = new NextRequest('https://ruvlora-admin.vercel.app/', {
      headers: { cookie: `__Host-ruvlora_admin_at=${aal2Token}` },
    });
    const aal2Res = evaluateAdminProxy(aal2Req, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(aal2Res.status).toBe(200);
  });

  it('lets a password-only session through when the API marked it mfa_off (two-factor turned off)', () => {
    const passwordOnly = makeJwtWithClaims({
      sub: 'admin-2',
      app_scope: 'admin',
      role: 'manager',
      aal: 'aal1',
      mfa_off: true,
      exp: Math.floor(Date.now() / 1000) + 900,
    });
    const res = evaluateAdminProxy(
      new NextRequest('https://ruvlora-admin.vercel.app/orders', {
        headers: { cookie: `__Host-ruvlora_admin_at=${passwordOnly}` },
      }),
      { apiUrlConfigured: true, nodeEnv: 'production' },
    );
    expect(res.status).toBe(200);

    // A string "true" is not the marker the API signs.
    const spoofish = makeJwtWithClaims({
      sub: 'admin-2',
      app_scope: 'admin',
      role: 'manager',
      aal: 'aal1',
      mfa_off: 'true',
      exp: Math.floor(Date.now() / 1000) + 900,
    });
    const spoofRes = evaluateAdminProxy(
      new NextRequest('https://ruvlora-admin.vercel.app/orders', {
        headers: { cookie: `__Host-ruvlora_admin_at=${spoofish}` },
      }),
      { apiUrlConfigured: true, nodeEnv: 'production' },
    );
    expect(spoofRes.status).toBe(307);
  });

  it('sanitizes ?next=https://evil.com open-redirect attempts on /login and /login/mfa', () => {
    const req = new NextRequest(
      'https://ruvlora-admin.vercel.app/login?next=https://evil.com/steal',
    );
    const res = evaluateAdminProxy(req, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://ruvlora-admin.vercel.app/login?next=%2F');
  });
});
