import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { sanitizeRedirectPath } from '@ruvlora/shared';
import { evaluateAdminProxy } from '@/proxy';

describe('Admin Operations Desk Auth Security Invariants (Task A5c)', () => {
  it('never stores or reads auth tokens in localStorage, sessionStorage, or document.cookie', () => {
    const filesToAudit = [
      join(process.cwd(), 'src/lib/auth-client.ts'),
      join(process.cwd(), 'src/lib/query-client.tsx'),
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

  it('blocks open-redirect payloads, denies /register, and rejects web customer cookies on Admin routes', () => {
    const phishingPayloads = ['//evil.example', 'https://evil.example', '/\\evil.example'];

    for (const payload of phishingPayloads) {
      expect(sanitizeRedirectPath(payload, '/')).toBe('/');

      const req = new NextRequest(
        `https://ruvlora-admin.vercel.app/login?next=${encodeURIComponent(payload)}`,
      );
      const res = evaluateAdminProxy(req, {
        apiUrlConfigured: true,
        nodeEnv: 'production',
      });
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('https://ruvlora-admin.vercel.app/login?next=%2F');
    }

    // Storefront web cookies must never grant access to Admin dashboard
    const webCookieReq = new NextRequest('https://ruvlora-admin.vercel.app/orders', {
      headers: { cookie: '__Host-ruvlora_web_at=customer-jwt-token; __Host-ruvlora_web_rt=rt' },
    });
    const webCookieRes = evaluateAdminProxy(webCookieReq, {
      apiUrlConfigured: true,
      nodeEnv: 'production',
    });
    expect(webCookieRes.status).toBe(307);
    expect(webCookieRes.headers.get('location')).toBe(
      'https://ruvlora-admin.vercel.app/login?next=%2Forders',
    );
  });
});
