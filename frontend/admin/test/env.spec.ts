import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAdminEnv, resolveAdminApiBaseUrl, storefrontProductUrl } from '@/lib/env';
import { ApiError, adminApiFetch } from '@/lib/query-client';

describe('getAdminEnv and resolveAdminApiBaseUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('allows all optional variables to be unset in client-demo mode even in Vercel production', () => {
    const env = getAdminEnv({
      NEXT_PUBLIC_API_URL: undefined,
      NEXT_PUBLIC_SUPABASE_URL: '',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: '  ',
      NEXT_PUBLIC_MEDIA_URL: undefined,
      VERCEL_ENV: 'production',
    });

    expect(env).toEqual({
      NEXT_PUBLIC_API_URL: undefined,
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
      NEXT_PUBLIC_MEDIA_URL: undefined,
    });
  });

  it('rejects malformed URLs and localhost URLs in Vercel production', () => {
    expect(() =>
      getAdminEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'not-a-valid-url',
      }),
    ).toThrow();

    expect(() =>
      getAdminEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321',
        VERCEL_ENV: 'production',
      }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    expect(() =>
      getAdminEnv({
        NEXT_PUBLIC_API_URL: 'http://127.0.0.1:4000',
        VERCEL_ENV: 'production',
      }),
    ).toThrow(/NEXT_PUBLIC_API_URL/);
  });

  it('falls back to http://localhost:4000 only outside production', () => {
    expect(
      resolveAdminApiBaseUrl({
        NEXT_PUBLIC_API_URL: undefined,
        NODE_ENV: 'development',
      }),
    ).toBe('http://localhost:4000');

    expect(
      resolveAdminApiBaseUrl({
        NEXT_PUBLIC_API_URL: undefined,
        NODE_ENV: 'production',
      }),
    ).toBeUndefined();
  });

  it('throws ApiError with API_NOT_CONFIGURED in production when NEXT_PUBLIC_API_URL is unset', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');

    const fetchMock = vi.fn<typeof fetch>();

    await expect(
      adminApiFetch('/admin/orders', {
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 503,
      code: 'API_NOT_CONFIGURED',
    } satisfies Partial<ApiError>);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('storefrontProductUrl', () => {
  it('builds the storefront product page URL without a double slash', () => {
    expect(
      storefrontProductUrl('khamrah-qahwa', {
        NEXT_PUBLIC_STOREFRONT_URL: 'https://ruvlora.com/',
        NODE_ENV: 'production',
      }),
    ).toBe('https://ruvlora.com/product/khamrah-qahwa');
  });

  it('falls back to the local web app in development and to null in production', () => {
    expect(
      storefrontProductUrl('a', { NEXT_PUBLIC_STOREFRONT_URL: '', NODE_ENV: 'development' }),
    ).toBe('http://localhost:3000/product/a');
    expect(
      storefrontProductUrl('a', { NEXT_PUBLIC_STOREFRONT_URL: '', NODE_ENV: 'production' }),
    ).toBeNull();
  });
});
