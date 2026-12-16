import { assertProductionSecrets } from '../src/config/app.config';

const good = 'x'.repeat(32);

describe('assertProductionSecrets (F-07)', () => {
  it('throws in production when AUTH_JWT_SECRET is missing', () => {
    expect(() => assertProductionSecrets({ NODE_ENV: 'production' })).toThrow(/AUTH_JWT_SECRET/);
  });

  it('throws in production when AUTH_JWT_SECRET is shorter than 32 characters', () => {
    expect(() =>
      assertProductionSecrets({ NODE_ENV: 'production', AUTH_JWT_SECRET: 'x'.repeat(31) }),
    ).toThrow(/AUTH_JWT_SECRET/);
  });

  it('throws in production when a set AUTH_TOTP_ENCRYPTION_KEY is too short', () => {
    expect(() =>
      assertProductionSecrets({
        NODE_ENV: 'production',
        AUTH_JWT_SECRET: good,
        AUTH_TOTP_ENCRYPTION_KEY: 'short',
      }),
    ).toThrow(/AUTH_TOTP_ENCRYPTION_KEY/);
  });

  it('passes in production with a 32-character secret', () => {
    expect(() =>
      assertProductionSecrets({ NODE_ENV: 'production', AUTH_JWT_SECRET: good }),
    ).not.toThrow();
  });

  it('does nothing outside production (dev fallback secrets stay allowed)', () => {
    expect(() => assertProductionSecrets({ NODE_ENV: 'development' })).not.toThrow();
  });
});
