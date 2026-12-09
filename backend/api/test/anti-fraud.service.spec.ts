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

  describe('checkBlocklist', () => {
    const service = () => new AntiFraudService(createConfigService(undefined));
    const blockedMessage = async () => {
      const err = await service()
        .checkBlocklist('01711111111', '203.0.113.10')
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ForbiddenException);
      return (err as ForbiddenException).message;
    };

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
});
