import { GLOBAL_THROTTLERS } from '../src/modules/throttler/throttler.module';
import { isTrustedInternalCall } from '../src/modules/throttler/throttler-behind-proxy.guard';

describe('AppThrottlerModule global throttler configuration', () => {
  it('registers only the default throttler globally so checkout/auth limits do not block every API route at 3 req/15m', () => {
    expect(GLOBAL_THROTTLERS).toHaveLength(1);
    expect(GLOBAL_THROTTLERS[0]).toEqual({
      name: 'default',
      ttl: 60_000,
      limit: 100,
    });
  });
});

describe('isTrustedInternalCall (web SSR -> api, skips the per-IP limit)', () => {
  const secret = 'k'.repeat(32);

  it('accepts only the exact configured key', () => {
    expect(isTrustedInternalCall(secret, secret)).toBe(true);
    expect(isTrustedInternalCall(`${secret}x`, secret)).toBe(false);
    expect(isTrustedInternalCall('k'.repeat(31), secret)).toBe(false);
    expect(isTrustedInternalCall(undefined, secret)).toBe(false);
    expect(isTrustedInternalCall([secret], secret)).toBe(false);
  });

  it('is off when the key is unset or shorter than 32 characters', () => {
    expect(isTrustedInternalCall('', '')).toBe(false);
    expect(isTrustedInternalCall(undefined, undefined)).toBe(false);
    expect(isTrustedInternalCall('short', 'short')).toBe(false);
  });
});
