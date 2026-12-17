import { describe, expect, it } from 'vitest';
import { getWebEnv } from '@/lib/env';

describe('getWebEnv', () => {
  it('allows all optional variables to be unset in client-demo mode even in Vercel production', () => {
    const env = getWebEnv({
      NEXT_PUBLIC_API_URL: undefined,
      NEXT_PUBLIC_SITE_URL: '',
      NEXT_PUBLIC_MEDIA_URL: '   ',
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: undefined,
      VERCEL_ENV: 'production',
    });

    expect(env).toEqual({
      NEXT_PUBLIC_API_URL: undefined,
      NEXT_PUBLIC_SITE_URL: undefined,
      NEXT_PUBLIC_MEDIA_URL: undefined,
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: undefined,
    });
  });

  it('accepts valid HTTPS URLs when VERCEL_ENV is production', () => {
    const env = getWebEnv({
      NEXT_PUBLIC_API_URL: 'https://api.ruvlora.com',
      NEXT_PUBLIC_SITE_URL: 'https://ruvlora-web.vercel.app',
      NEXT_PUBLIC_MEDIA_URL: 'https://media.ruvlora.com',
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAA_site_key',
      VERCEL_ENV: 'production',
    });

    expect(env).toEqual({
      NEXT_PUBLIC_API_URL: 'https://api.ruvlora.com',
      NEXT_PUBLIC_SITE_URL: 'https://ruvlora-web.vercel.app',
      NEXT_PUBLIC_MEDIA_URL: 'https://media.ruvlora.com',
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAA_site_key',
    });
  });

  it('rejects malformed or non-HTTP URLs', () => {
    expect(() =>
      getWebEnv({
        NEXT_PUBLIC_API_URL: 'not-a-url',
      }),
    ).toThrow();

    expect(() =>
      getWebEnv({
        NEXT_PUBLIC_MEDIA_URL: 'ftp://media.ruvlora.com',
      }),
    ).toThrow();
  });

  it('rejects localhost and loopback URLs when VERCEL_ENV is production, but allows them in dev', () => {
    expect(() =>
      getWebEnv({
        NEXT_PUBLIC_API_URL: 'http://localhost:4000',
        VERCEL_ENV: 'production',
      }),
    ).toThrow(/NEXT_PUBLIC_API_URL/);

    expect(() =>
      getWebEnv({
        NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3000',
        VERCEL_ENV: 'production',
      }),
    ).toThrow(/NEXT_PUBLIC_SITE_URL/);

    expect(
      getWebEnv({
        NEXT_PUBLIC_API_URL: 'http://localhost:4000',
        VERCEL_ENV: 'development',
      }).NEXT_PUBLIC_API_URL,
    ).toBe('http://localhost:4000');
  });

  it('rejects localhost in a production build for a public site even off Vercel (Docker VPS)', () => {
    expect(() =>
      getWebEnv({
        NEXT_PUBLIC_API_URL: 'http://localhost:4000',
        NEXT_PUBLIC_SITE_URL: 'https://ruvlora.com',
        VERCEL_ENV: undefined,
        NODE_ENV: 'production',
      }),
    ).toThrow(/NEXT_PUBLIC_API_URL/);

    // Local prod builds (E2E) serve the site itself from localhost.
    expect(
      getWebEnv({
        NEXT_PUBLIC_API_URL: 'http://localhost:4000',
        NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
        VERCEL_ENV: undefined,
        NODE_ENV: 'production',
      }).NEXT_PUBLIC_API_URL,
    ).toBe('http://localhost:4000');

    // next dev with a real site URL keeps working.
    expect(
      getWebEnv({
        NEXT_PUBLIC_API_URL: 'http://localhost:4000',
        NEXT_PUBLIC_SITE_URL: 'https://ruvlora.com',
        VERCEL_ENV: undefined,
        NODE_ENV: 'development',
      }).NEXT_PUBLIC_API_URL,
    ).toBe('http://localhost:4000');
  });
});
