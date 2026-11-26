import type { ConfigService } from '@nestjs/config';
import { AntiFraudService } from '../src/modules/orders/anti-fraud.service';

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
});
