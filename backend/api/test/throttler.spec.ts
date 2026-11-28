import { GLOBAL_THROTTLERS } from '../src/modules/throttler/throttler.module';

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
