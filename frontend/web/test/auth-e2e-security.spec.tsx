import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { sanitizeRedirectPath } from '@ruvlora/shared';
import { evaluateStorefrontProxy } from '@/proxy';

describe('Storefront Auth Security Invariants (Task A5c)', () => {
  it('never stores or reads auth tokens in localStorage, sessionStorage, or document.cookie', () => {
    const filesToAudit = [
      join(process.cwd(), 'src/lib/auth-client.ts'),
      join(process.cwd(), 'src/components/providers/auth-provider.tsx'),
      ...readdirSync(join(process.cwd(), 'src/components/auth'))
        .filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'))
        .map((f) => join(process.cwd(), 'src/components/auth', f)),
    ];

    for (const filePath of filesToAudit) {
      const source = readFileSync(filePath, 'utf-8');
      expect(source).not.toMatch(/\blocalStorage\b/);
      expect(source).not.toMatch(/\bsessionStorage\b/);
      expect(source).not.toMatch(/\bdocument\.cookie\b/);
    }
  });

  it('blocks open-redirect payloads on /login and enforces X-Robots-Tag: noindex on all auth routes', () => {
    const phishingPayloads = [
      '//evil.example/steal',
      'https://evil.example/phish',
      '/\\evil.example',
      'javascript:alert(1)',
    ];

    for (const payload of phishingPayloads) {
      expect(sanitizeRedirectPath(payload, '/account')).toBe('/account');

      const req = new NextRequest(
        `https://ruvlora-web.vercel.app/login?next=${encodeURIComponent(payload)}`,
      );
      const res = evaluateStorefrontProxy(req, {
        apiUrlConfigured: true,
        nodeEnv: 'production',
      });
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://ruvlora-web.vercel.app/login?next=%2Faccount',
      );
    }

    for (const path of [
      '/login',
      '/register',
      '/verify-email',
      '/forgot-password',
      '/reset-password',
    ]) {
      const req = new NextRequest(`https://ruvlora-web.vercel.app${path}`);
      const res = evaluateStorefrontProxy(req, {
        apiUrlConfigured: true,
        nodeEnv: 'production',
      });
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
    }
  });
});
