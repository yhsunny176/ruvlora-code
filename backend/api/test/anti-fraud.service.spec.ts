import type { ConfigService } from '@nestjs/config';
import { ForbiddenException } from '@nestjs/common';
import { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import { db } from '../src/database';

jest.mock('../src/database', () => ({ db: { select: jest.fn() } }));

// Each db.select() chain resolves .limit() with the next queued rows.
const queueSelects = (...results: unknown[][]) => {
  const limit = jest.fn();
  results.forEach((rows) => limit.mockResolvedValueOnce(rows));
  const chain = { from: () => chain, where: () => chain, limit };
  (db.select as jest.Mock).mockReturnValue(chain);
};

describe('AntiFraudService', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalTurnstileSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  const originalFetch = global.fetch;

  const createConfigService = (secret?: string): ConfigService =>
    ({
      get: jest.fn((key: string) =>
        key === 'CLOUDFLARE_TURNSTILE_SECRET_KEY' ? secret : undefined,
      ),
    }) as unknown as ConfigService;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalTurnstileSecret === undefined) {
      delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    } else {
      process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = originalTurnstileSecret;
    }
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('rejects test- prefixed tokens in production when secret key is missing', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new AntiFraudService(createConfigService(undefined));
    const result = await service.verifyTurnstileToken('test-bypass-token', '203.0.113.10');

    expect(result).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('verifies test- prefixed tokens against Cloudflare siteverify in production when secret is configured', async () => {
    process.env.NODE_ENV = 'production';
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] }),
      })
      .mockResolvedValueOnce({
        json: async () => ({ success: true }),
      });
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new AntiFraudService(createConfigService('live-secret-key'));

    const rejected = await service.verifyTurnstileToken('test-bypass-token', '203.0.113.10');
    const accepted = await service.verifyTurnstileToken('test-bypass-token', '203.0.113.10');

    expect(rejected).toBe(false);
    expect(accepted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('bypasses Cloudflare verification without calling fetch when NODE_ENV is test', async () => {
    process.env.NODE_ENV = 'test';
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new AntiFraudService(createConfigService('live-secret-key'));
    const result = await service.verifyTurnstileToken('test-valid-token', '127.0.0.1');

    expect(result).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lets checkout through without a secret outside production (local dev)', async () => {
    process.env.NODE_ENV = 'development';
    delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new AntiFraudService(createConfigService(undefined));
    expect(await service.verifyTurnstileToken('any', '203.0.113.10')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails closed when Cloudflare cannot be reached', async () => {
    process.env.NODE_ENV = 'production';
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNRESET')) as unknown as typeof fetch;

    const service = new AntiFraudService(createConfigService('live-secret-key'));
    expect(await service.verifyTurnstileToken('token', '203.0.113.10')).toBe(false);
  });

  it('omits remoteip when the client IP is unknown', async () => {
    process.env.NODE_ENV = 'production';
    const fetchMock = jest.fn().mockResolvedValue({ json: async () => ({ success: true }) });
    global.fetch = fetchMock as unknown as typeof fetch;

    const service = new AntiFraudService(createConfigService('live-secret-key'));
    expect(await service.verifyTurnstileToken('token', '')).toBe(true);
    const body = (fetchMock.mock.calls[0] as [string, { body: URLSearchParams }])[1].body;
    expect(body.get('response')).toBe('token');
    expect(body.has('remoteip')).toBe(false);
  });

  describe('checkBlocklist', () => {
    const service = () => new AntiFraudService(createConfigService(undefined));
    const blockedMessage = async () => {
      const err = await service()
        .checkBlocklist('01711111111', '203.0.113.10')
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ForbiddenException);
      return (err as ForbiddenException).message;
    };

    it('skips the lookup when there is no phone and no IP', async () => {
      queueSelects();
      (db.select as jest.Mock).mockClear();
      await expect(service().checkBlocklist('', '')).resolves.toBeUndefined();
      expect(db.select).not.toHaveBeenCalled();
    });

    it('passes when nothing is blocked', async () => {
      queueSelects([]);
      await expect(service().checkBlocklist('01711111111', '')).resolves.toBeUndefined();
    });

    it("shows the admin's reason when one is stored", async () => {
      queueSelects([{ type: 'phone', value: '01711111111', reason: 'Repeated returns' }]);
      expect(await blockedMessage()).toBe('Order cannot be placed: Repeated returns');
    });

    it('shows a polite message with the support phone from general settings', async () => {
      queueSelects(
        [{ type: 'ip', value: '203.0.113.10', reason: '' }],
        [{ value: { storeName: 'Ruvlora', logoUrl: null, supportPhone: '01999999999' } }],
      );
      expect(await blockedMessage()).toBe(
        "We couldn't place this order online. Please call us at 01999999999 and we'll help you complete it.",
      );
    });

    it('falls back to the footer phone when no support phone is set', async () => {
      queueSelects([{ type: 'ip', value: '203.0.113.10', reason: null }], []);
      expect(await blockedMessage()).toBe(
        "We couldn't place this order online. Please call us at +8801751832763 and we'll help you complete it.",
      );
    });
  });

  describe('findBlockedPhone (manual orders)', () => {
    const service = () => new AntiFraudService(createConfigService(undefined));

    it('returns null for a phone that is not blocked', async () => {
      queueSelects([]);
      expect(await service().findBlockedPhone('01711111111')).toBeNull();
    });

    it("returns the admin's reason", async () => {
      queueSelects([{ reason: 'Repeated returns' }]);
      expect(await service().findBlockedPhone('+8801711111111')).toEqual({
        reason: 'Repeated returns',
      });
    });

    it('gives a default reason when none was stored', async () => {
      queueSelects([{ reason: '' }]);
      expect(await service().findBlockedPhone('01711111111')).toEqual({
        reason: 'Suspicious order activity',
      });
    });
  });
});
