import { SmartposProvider } from '../src/modules/fraud-check/smartpos.provider';

// Built at runtime and low-entropy so secret scanners don't mistake the test value for a real key.
const KEY = 'x'.repeat(24);

/** Sample from https://fraudchecker.smartposbd.com/api-docs (2026-12-08), trimmed. */
const SAMPLE = {
  phone: '01614322788',
  score: 97.67,
  source: 'database_cache',
  status: 'Safe',
  response: {
    steadfast: {
      data: { total: 30, cancel: 1, success: 29, returnPercentage: 2.0, deliveredPercentage: 97.0 },
      status: true,
      message: 'Successful.',
    },
    pathao: {
      data: { total: 53, cancel: 1, success: 52, rating: 'excellent_customer' },
      status: true,
      message: 'Successful.',
    },
    carrybee: { data: { total: 3, cancel: 0, success: 3 }, status: true, message: 'Successful.' },
    paperfly: {
      data: { total: 0, cancel: 0, success: 0, rating: 'No Data Available' },
      status: true,
      message: 'Successful.',
    },
    redx: { data: { total: 0, cancel: 0, success: 0 }, status: true, message: 'Successful.' },
  },
  total_parcel: 86,
  cancel_parcel: 2,
  success_parcel: 84,
  community_reports: [{ report_code: 'vvfmgov', status: 'verified' }],
  unresolved_reports: 1,
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function providerWith(fetchImpl: jest.Mock, options: { domain?: string; timeoutMs?: number } = {}) {
  return new SmartposProvider(
    { apiKey: KEY, domain: options.domain },
    fetchImpl as unknown as typeof fetch,
    options.timeoutMs ?? 8000,
  );
}

describe('SmartposProvider.check', () => {
  it('sends the phone in 01… form with the key header and maps the documented sample', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, SAMPLE));
    const outcome = await providerWith(fetchImpl).check('+8801614322788');

    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://fraudchecker.smartposbd.com/api/v1/fraud-check');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ phone: '01614322788' });
    const headers = new Headers(init.headers);
    expect(headers.get('X-API-KEY')).toBe(KEY);
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.has('X-Domain')).toBe(false);

    expect(outcome).toEqual({
      ok: true,
      result: {
        provider: 'smartpos',
        totalParcels: 86,
        delivered: 84,
        returned: 2,
        successRate: 97.67,
        reports: 1,
        couriers: [
          { name: 'Steadfast', total: 30, delivered: 29, returned: 1 },
          { name: 'Pathao', total: 53, delivered: 52, returned: 1 },
          { name: 'CarryBee', total: 3, delivered: 3, returned: 0 },
          { name: 'Paperfly', total: 0, delivered: 0, returned: 0 },
          { name: 'RedX', total: 0, delivered: 0, returned: 0 },
        ],
      },
    });
  });

  it('sends X-Domain only when a domain is set', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, SAMPLE));
    await providerWith(fetchImpl, { domain: 'ruvlora.com' }).check('01614322788');
    const init = fetchImpl.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).get('X-Domain')).toBe('ruvlora.com');
  });

  it('handles a brand-new number, string counts, a failed courier and missing reports', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      jsonResponse(200, {
        phone: '01712345678',
        status: 'Safe',
        response: {
          steadfast: { data: { total: '0', cancel: '0', success: '0' }, status: true },
          pathao: { status: false, message: 'Courier timeout' },
          mystery_courier: { data: { total: 2, cancel: 1, success: 1 }, status: true },
        },
        total_parcel: '2',
        cancel_parcel: 1,
        success_parcel: 1,
      }),
    );
    const outcome = await providerWith(fetchImpl).check('01712345678');
    expect(outcome).toEqual({
      ok: true,
      result: {
        provider: 'smartpos',
        totalParcels: 2,
        delivered: 1,
        returned: 1,
        successRate: 50,
        reports: 0,
        couriers: [
          { name: 'Steadfast', total: 0, delivered: 0, returned: 0 },
          { name: 'Mystery Courier', total: 2, delivered: 1, returned: 1 },
        ],
      },
    });
  });

  it('gives a null success rate when there are no parcels at all', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(
        jsonResponse(200, { total_parcel: 0, cancel_parcel: 0, success_parcel: 0, response: {} }),
      );
    const outcome = await providerWith(fetchImpl).check('01712345678');
    expect(outcome.ok && outcome.result.successRate).toBeNull();
  });

  it.each([
    [401, { message: 'Unauthenticated' }, 'API key rejected', false],
    [403, { message: 'Domain not allowed' }, 'API key blocked (disabled or domain lock)', false],
    [403, { message: 'Monthly quota exceeded' }, 'Quota used up', true],
    [429, { message: 'Too many requests' }, 'Rate limited', true],
    [429, { message: 'Search quota limit reached' }, 'Quota used up', true],
    [400, { message: 'Invalid phone' }, 'Phone number rejected', false],
    [422, { message: 'phone required' }, 'Phone number rejected', false],
    [500, { message: 'Courier down' }, 'SmartPOS server error (500)', true],
    [503, 'not json', 'SmartPOS server error (503)', true],
  ])('maps HTTP %i %j to "%s"', async (status, body, reason, retryable) => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(status, body));
    await expect(providerWith(fetchImpl).check('01712345678')).resolves.toEqual({
      ok: false,
      reason,
      retryable,
    });
  });

  it('treats an unknown 200 body as a retryable failure', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, { hello: 'world' }));
    await expect(providerWith(fetchImpl).check('01712345678')).resolves.toEqual({
      ok: false,
      reason: 'Unexpected SmartPOS response',
      retryable: true,
    });
    const notJson = jest.fn().mockResolvedValue(new Response('<html>', { status: 200 }));
    await expect(providerWith(notJson).check('01712345678')).resolves.toEqual({
      ok: false,
      reason: 'Unexpected SmartPOS response',
      retryable: true,
    });
  });

  it('times out instead of hanging', async () => {
    const fetchImpl = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    await expect(providerWith(fetchImpl, { timeoutMs: 20 }).check('01712345678')).resolves.toEqual({
      ok: false,
      reason: 'SmartPOS timed out',
      retryable: true,
    });
  });

  it('reports a network failure without leaking the key', async () => {
    const fetchImpl = jest
      .fn()
      .mockRejectedValue(new Error(`connect ECONNREFUSED (X-API-KEY: ${KEY})`));
    const outcome = await providerWith(fetchImpl).check('01712345678');
    expect(outcome).toEqual({ ok: false, reason: 'SmartPOS unreachable', retryable: true });
    expect(JSON.stringify(outcome)).not.toContain(KEY);
  });

  it('refuses a number that is not a Bangladesh mobile without calling the API', async () => {
    const fetchImpl = jest.fn();
    await expect(providerWith(fetchImpl).check('12345')).resolves.toEqual({
      ok: false,
      reason: 'Phone number rejected',
      retryable: false,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('SmartposProvider configuration and quota', () => {
  it('is configured only with a key', () => {
    expect(new SmartposProvider({ apiKey: '' }).isConfigured()).toBe(false);
    expect(new SmartposProvider({ apiKey: '  ' }).isConfigured()).toBe(false);
    expect(new SmartposProvider({ apiKey: KEY }).isConfigured()).toBe(true);
  });

  it('does not call the API without a key', async () => {
    const fetchImpl = jest.fn();
    const provider = new SmartposProvider({ apiKey: '' }, fetchImpl as unknown as typeof fetch);
    await expect(provider.check('01712345678')).resolves.toEqual({
      ok: false,
      reason: 'No SmartPOS API key',
      retryable: false,
    });
    await expect(provider.getQuota()).resolves.toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('reads the monthly quota', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      jsonResponse(200, {
        status: 'success',
        data: {
          type: 'merchant_monthly',
          total: 1000,
          used: 24,
          remaining: 976,
          resets_at: '2026-11-30T23:59:59+06:00',
        },
      }),
    );
    await expect(providerWith(fetchImpl).getQuota()).resolves.toEqual({
      period: 'month',
      total: 1000,
      used: 24,
      remaining: 976,
      resetsAt: '2026-11-30T23:59:59+06:00',
    });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://fraudchecker.smartposbd.com/api/v1/quota');
    expect(init.method).toBe('GET');
  });

  it('reads the free plan daily quota (live shape, 2026-12-08)', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      jsonResponse(200, {
        status: 'success',
        data: {
          type: 'merchant_daily',
          plan_name: 'Free',
          plan_slug: 'free',
          total: 20,
          used: 0,
          remaining: 20,
          resets_at: '2026-12-08T23:59:59+06:00',
          subscription_ends_at: null,
          is_paid_active: false,
        },
      }),
    );
    await expect(providerWith(fetchImpl).getQuota()).resolves.toEqual({
      period: 'day',
      total: 20,
      used: 0,
      remaining: 20,
      resetsAt: '2026-12-08T23:59:59+06:00',
    });
  });

  it('returns null quota on any failure', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(500, {}));
    await expect(providerWith(fetchImpl).getQuota()).resolves.toBeNull();
    const broken = jest.fn().mockRejectedValue(new Error('down'));
    await expect(providerWith(broken).getQuota()).resolves.toBeNull();
  });
});
