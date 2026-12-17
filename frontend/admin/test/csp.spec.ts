import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { buildAdminCsp, createNonce } from '@/lib/csp';
import { proxy } from '@/proxy';

function directive(csp: string, name: string): string | undefined {
  return csp.split('; ').find((d) => d === name || d.startsWith(`${name} `));
}

describe('admin CSP (F-17)', () => {
  it('allows scripts by nonce only in production: no unsafe-inline, no unsafe-eval', () => {
    const csp = buildAdminCsp('abc123', { NODE_ENV: 'production' });
    const scriptSrc = directive(csp, 'script-src');
    expect(scriptSrc).toContain("'nonce-abc123'");
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain('unsafe-inline');
    expect(scriptSrc).not.toContain('unsafe-eval');
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
  });

  it('keeps unsafe-eval for dev only', () => {
    expect(directive(buildAdminCsp('n', { NODE_ENV: 'development' }), 'script-src')).toContain(
      "'unsafe-eval'",
    );
  });

  it('upgrades insecure requests on Vercel or an https site (VPS), not on a localhost build', () => {
    const has = (env: Parameters<typeof buildAdminCsp>[1]) =>
      directive(buildAdminCsp('n', env), 'upgrade-insecure-requests') !== undefined;
    expect(has({ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'https://ruvlora.com' })).toBe(true);
    expect(has({ NODE_ENV: 'production', VERCEL: '1' })).toBe(true);
    expect(has({ NODE_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' })).toBe(
      false,
    );
    expect(has({ NODE_ENV: 'production' })).toBe(false);
  });

  it('allows the API, Supabase and media origins for fetches and media for images', () => {
    const csp = buildAdminCsp('n', {
      NODE_ENV: 'production',
      NEXT_PUBLIC_API_URL: 'https://api.ruvlora.com/v1',
      NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
      NEXT_PUBLIC_MEDIA_URL: 'https://media.ruvlora.com',
    });
    expect(directive(csp, 'connect-src')).toContain('https://api.ruvlora.com');
    expect(directive(csp, 'connect-src')).toContain('https://x.supabase.co');
    expect(directive(csp, 'img-src')).toContain('https://media.ruvlora.com');
  });

  it('allows the GlitchTip origin without the DSN key, only when a DSN is set', () => {
    const withDsn = buildAdminCsp('n', {
      NODE_ENV: 'production',
      NEXT_PUBLIC_GLITCHTIP_DSN: 'https://publickey@errors.example.com/3',
    });
    expect(directive(withDsn, 'connect-src')).toContain('https://errors.example.com');
    expect(withDsn).not.toContain('publickey');
    expect(buildAdminCsp('n', { NODE_ENV: 'production' })).not.toContain('errors.example.com');
  });

  it('makes a fresh nonce each time', () => {
    expect(createNonce()).not.toBe(createNonce());
  });

  it('proxy sends the same nonce CSP to the browser and to the renderer, also on redirects', () => {
    const res = proxy(new NextRequest('https://admin.ruvlora.com/login'));
    const csp = res.headers.get('content-security-policy');
    const nonce = /'nonce-([^']+)'/.exec(csp ?? '')?.[1];
    expect(nonce).toBeTruthy();
    // NextResponse.next({ request: { headers } }) forwards overridden request headers like this.
    expect(res.headers.get('x-middleware-request-content-security-policy')).toBe(csp);

    const redirect = proxy(new NextRequest('https://admin.ruvlora.com/register'));
    expect(redirect.status).toBe(307);
    expect(redirect.headers.get('content-security-policy')).toContain("'nonce-");
  });
});
