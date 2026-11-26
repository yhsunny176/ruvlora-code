import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { verifyDeployment } from './verify-deployment.mjs';

function createSecurityHeaders(overrides = {}) {
  const headers = new Headers({
    'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
    'content-security-policy': "default-src 'self'",
    'x-frame-options': 'DENY',
    'x-content-type-options': 'nosniff',
    ...overrides,
  });
  return headers;
}

function createMockFetch({
  rootStatus = 200,
  rootBody = '<!doctype html><html><body>Ruvlora</body></html>',
  rootHeaders = {},
  healthStatus = 200,
  healthPayload = { status: 'ok', app: 'web' },
  healthHeaders = { 'cache-control': 'no-store' },
} = {}) {
  return async (targetUrl) => {
    const pathname = new URL(targetUrl).pathname;
    if (pathname === '/api/health') {
      return new Response(JSON.stringify(healthPayload), {
        status: healthStatus,
        headers: createSecurityHeaders(healthHeaders),
      });
    }

    return new Response(rootBody, {
      status: rootStatus,
      headers: createSecurityHeaders(rootHeaders),
    });
  };
}

describe('verifyDeployment', () => {
  it('passes for web when root, /api/health, and required security headers match', async () => {
    const result = await verifyDeployment({
      app: 'web',
      url: 'https://ruvlora-web.vercel.app/',
      retries: 1,
      delayMs: 0,
      fetchImpl: createMockFetch({
        healthPayload: { status: 'ok', app: 'web' },
      }),
    });

    assert.equal(result.app, 'web');
    assert.equal(result.url, 'https://ruvlora-web.vercel.app');
    assert.equal(result.healthStatus, 200);
    assert.equal(result.attempts, 1);
  });

  it('passes for admin when x-robots-tag contains noindex', async () => {
    const result = await verifyDeployment({
      app: 'admin',
      url: 'https://ruvlora-admin.vercel.app',
      retries: 1,
      delayMs: 0,
      fetchImpl: createMockFetch({
        rootHeaders: { 'x-robots-tag': 'noindex, nofollow, noarchive' },
        healthPayload: { status: 'ok', app: 'admin' },
        healthHeaders: {
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow, noarchive',
        },
      }),
    });

    assert.equal(result.app, 'admin');
    assert.deepEqual(result.payload, { status: 'ok', app: 'admin' });
  });

  it('fails when a required security header is missing', async () => {
    await assert.rejects(
      () =>
        verifyDeployment({
          app: 'web',
          url: 'https://ruvlora-web.vercel.app',
          retries: 1,
          delayMs: 0,
          fetchImpl: async () => {
            const headers = createSecurityHeaders();
            headers.delete('content-security-policy');
            return new Response('<html>ok</html>', { status: 200, headers });
          },
        }),
      /content-security-policy/,
    );
  });

  it('fails when /api/health returns non-200 status', async () => {
    await assert.rejects(
      () =>
        verifyDeployment({
          app: 'web',
          url: 'https://ruvlora-web.vercel.app',
          retries: 1,
          delayMs: 0,
          fetchImpl: createMockFetch({
            healthStatus: 503,
            healthPayload: { status: 'error', app: 'web' },
          }),
        }),
      /HTTP 503/,
    );
  });

  it('fails when /api/health returns mismatched app payload or missing no-store', async () => {
    await assert.rejects(
      () =>
        verifyDeployment({
          app: 'web',
          url: 'https://ruvlora-web.vercel.app',
          retries: 1,
          delayMs: 0,
          fetchImpl: createMockFetch({
            healthPayload: { status: 'ok', app: 'admin' },
          }),
        }),
      /unexpected payload/,
    );

    await assert.rejects(
      () =>
        verifyDeployment({
          app: 'web',
          url: 'https://ruvlora-web.vercel.app',
          retries: 1,
          delayMs: 0,
          fetchImpl: createMockFetch({
            healthHeaders: { 'cache-control': 'public, max-age=60' },
          }),
        }),
      /no-store/,
    );
  });

  it('fails for admin when x-robots-tag is missing noindex', async () => {
    await assert.rejects(
      () =>
        verifyDeployment({
          app: 'admin',
          url: 'https://ruvlora-admin.vercel.app',
          retries: 1,
          delayMs: 0,
          fetchImpl: createMockFetch({
            healthPayload: { status: 'ok', app: 'admin' },
          }),
        }),
      /x-robots-tag/,
    );
  });

  it('retries transient failures and succeeds once edge propagation completes', async () => {
    let calls = 0;
    const result = await verifyDeployment({
      app: 'web',
      url: 'https://ruvlora-web.vercel.app',
      retries: 3,
      delayMs: 10,
      sleepImpl: async () => {},
      fetchImpl: async (targetUrl) => {
        calls += 1;
        if (calls === 1) {
          return new Response('warming up', { status: 503 });
        }
        return createMockFetch({
          healthPayload: { status: 'ok', app: 'web' },
        })(targetUrl);
      },
    });

    assert.equal(result.attempts, 2);
  });
});
