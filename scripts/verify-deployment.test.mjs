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

function createApiFetch({
  healthStatus = 200,
  healthPayload = {
    status: 'ok',
    info: { database: { status: 'up' } },
    error: {},
    details: { database: { status: 'up' } },
  },
  healthHeaders = { 'cache-control': 'no-cache, no-store, must-revalidate' },
} = {}) {
  const calls = [];
  const fetchImpl = async (targetUrl) => {
    calls.push(new URL(targetUrl).pathname);
    return new Response(JSON.stringify(healthPayload), {
      status: healthStatus,
      headers: createSecurityHeaders(healthHeaders),
    });
  };
  return { fetchImpl, calls };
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
  it('passes for api when /health reports the database up', async () => {
    const { fetchImpl, calls } = createApiFetch();
    const result = await verifyDeployment({
      app: 'api',
      url: 'https://ruvlora-api.vercel.app',
      retries: 1,
      delayMs: 0,
      fetchImpl,
    });

    assert.equal(result.app, 'api');
    assert.equal(result.healthStatus, 200);
    assert.deepEqual(calls, ['/health']);
  });

  it('fails for api when the database is down', async () => {
    const { fetchImpl } = createApiFetch({
      healthStatus: 503,
      healthPayload: { status: 'error', details: { database: { status: 'down' } } },
    });
    await assert.rejects(
      verifyDeployment({
        app: 'api',
        url: 'https://ruvlora-api.vercel.app',
        retries: 1,
        delayMs: 0,
        fetchImpl,
      }),
      /returned HTTP 503/,
    );
  });

  it('fails for api when /health is 200 but the database is not up', async () => {
    const { fetchImpl } = createApiFetch({
      healthPayload: { status: 'ok', details: { database: { status: 'down' } } },
    });
    await assert.rejects(
      verifyDeployment({
        app: 'api',
        url: 'https://ruvlora-api.vercel.app',
        retries: 1,
        delayMs: 0,
        fetchImpl,
      }),
      /database/,
    );
  });

  it('fails for api when security headers are missing', async () => {
    const { fetchImpl } = createApiFetch({
      healthHeaders: { 'cache-control': 'no-store', 'x-frame-options': '' },
    });
    await assert.rejects(
      verifyDeployment({
        app: 'api',
        url: 'https://ruvlora-api.vercel.app',
        retries: 1,
        delayMs: 0,
        fetchImpl,
      }),
      /x-frame-options/,
    );
  });
  it('explains a redirect to another site (e.g. Vercel Authentication on previews)', async () => {
    const fetchImpl = async () => {
      const response = new Response('<html>Log in to Vercel</html>', {
        status: 200,
        headers: createSecurityHeaders({ 'cache-control': 'public, max-age=0, must-revalidate' }),
      });
      Object.defineProperty(response, 'redirected', { value: true });
      Object.defineProperty(response, 'url', { value: 'https://vercel.com/login?next=%2Fsso-api' });
      return response;
    };
    await assert.rejects(
      verifyDeployment({
        app: 'api',
        url: 'https://ruvlora-api-abc.vercel.app',
        retries: 1,
        delayMs: 0,
        fetchImpl,
      }),
      /redirected to https:\/\/vercel\.com.*Deployment Protection/,
    );
  });

  it('still allows redirects that stay on the deployment origin', async () => {
    const { fetchImpl } = createApiFetch();
    const wrapped = async (url) => {
      const response = await fetchImpl(url);
      Object.defineProperty(response, 'redirected', { value: true });
      Object.defineProperty(response, 'url', { value: 'https://ruvlora-api.vercel.app/health/' });
      return response;
    };
    const result = await verifyDeployment({
      app: 'api',
      url: 'https://ruvlora-api.vercel.app',
      retries: 1,
      delayMs: 0,
      fetchImpl: wrapped,
    });
    assert.equal(result.healthStatus, 200);
  });
  it('sends the Vercel protection bypass header when a secret is given', async () => {
    const seen = [];
    const { fetchImpl } = createApiFetch();
    const spy = async (url, init) => {
      seen.push(init?.headers?.['x-vercel-protection-bypass']);
      return fetchImpl(url, init);
    };
    await verifyDeployment({
      app: 'api',
      url: 'https://ruvlora-api-abc.vercel.app',
      retries: 1,
      delayMs: 0,
      bypassSecret: 'bypass-123',
      fetchImpl: spy,
    });
    assert.deepEqual(seen, ['bypass-123']);
  });

  it('sends no bypass header when no secret is configured', async () => {
    const seen = [];
    const spy = async (url, init) => {
      seen.push(init?.headers ?? null);
      return createMockFetch()(url, init);
    };
    await verifyDeployment({
      app: 'web',
      url: 'https://ruvlora-web.vercel.app',
      retries: 1,
      delayMs: 0,
      bypassSecret: '   ',
      fetchImpl: spy,
    });
    assert.deepEqual(seen, [null, null]);
  });
  it('includes the start of the response body when /health is not 200', async () => {
    const fetchImpl = async () =>
      new Response('A server error has occurred\n\nFUNCTION_INVOCATION_FAILED\n', {
        status: 500,
        headers: createSecurityHeaders({ 'cache-control': 'no-store' }),
      });
    await assert.rejects(
      verifyDeployment({
        app: 'api',
        url: 'https://ruvlora-api.vercel.app',
        retries: 1,
        delayMs: 0,
        fetchImpl,
      }),
      /HTTP 500 \(expected 200\).*FUNCTION_INVOCATION_FAILED/s,
    );
  });
});
