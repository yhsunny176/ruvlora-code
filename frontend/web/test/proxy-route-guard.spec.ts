import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { evaluateStorefrontProxy } from '@/proxy';

describe('Storefront Next.js Route Guard (proxy.ts)', () => {
  it('allows /account in standalone Vercel client-demo mode when NEXT_PUBLIC_API_URL is unset', () => {
    const req = new NextRequest('https://ruvlora-web.vercel.app/account');
    const res = evaluateStorefrontProxy(req, {
      apiUrlConfigured: false,
      nodeEnv: 'production',
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
  });

  it('redirects unauthenticated /account visitors to /login?next=... when API URL is configured', () => {
    const req = new NextRequest('https://ruvlora-web.vercel.app/account?tab=orders');
    const res = evaluateStorefrontProxy(req, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://ruvlora-web.vercel.app/login?next=%2Faccount%3Ftab%3Dorders',
    );
  });

  it('sanitizes open-redirect ?next=//evil.com query parameters on /login', () => {
    const req = new NextRequest('https://ruvlora-web.vercel.app/login?next=//evil.com/phish');
    const res = evaluateStorefrontProxy(req, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://ruvlora-web.vercel.app/login?next=%2F');
  });

  it('allows /account when __Host-ruvlora_web_at cookie is present and rejects non-__Host- cookie in production', () => {
    const forgedReq = new NextRequest('https://ruvlora-web.vercel.app/account', {
      headers: { cookie: 'ruvlora_web_at=forged-subdomain-token' },
    });
    const forgedRes = evaluateStorefrontProxy(forgedReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(forgedRes.status).toBe(307);

    const validReq = new NextRequest('https://ruvlora-web.vercel.app/account', {
      headers: { cookie: '__Host-ruvlora_web_at=valid-jwt-token' },
    });
    const validRes = evaluateStorefrontProxy(validReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(validRes.status).toBe(200);
    expect(validRes.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
  });

  it('protects /profile identically to /account (307 -> /login?next=/profile when unauthenticated, 200 with noindex when signed in or in demo mode)', () => {
    const demoReq = new NextRequest('https://ruvlora-web.vercel.app/profile');
    const demoRes = evaluateStorefrontProxy(demoReq, {
      apiUrlConfigured: false,
      nodeEnv: 'production',
    });
    expect(demoRes.status).toBe(200);
    expect(demoRes.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');

    const unauthReq = new NextRequest('https://ruvlora-web.vercel.app/profile');
    const unauthRes = evaluateStorefrontProxy(unauthReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(unauthRes.status).toBe(307);
    expect(unauthRes.headers.get('location')).toBe(
      'https://ruvlora-web.vercel.app/login?next=%2Fprofile',
    );

    const forgedReq = new NextRequest('https://ruvlora-web.vercel.app/profile', {
      headers: { cookie: 'ruvlora_web_at=forged-subdomain-token' },
    });
    const forgedRes = evaluateStorefrontProxy(forgedReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(forgedRes.status).toBe(307);

    const validReq = new NextRequest('https://ruvlora-web.vercel.app/profile', {
      headers: { cookie: '__Host-ruvlora_web_at=valid-jwt-token' },
    });
    const validRes = evaluateStorefrontProxy(validReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(validRes.status).toBe(200);
    expect(validRes.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
  });
});
