import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AuthApiError,
  fetchCurrentCustomer,
  isAuthApiConfigured,
  loginCustomer,
  logoutAllCustomerSessions,
  logoutCustomer,
  registerCustomer,
  resolveAuthApiUrl,
  verifyCustomerEmail,
} from '@/lib/auth-client';

describe('Storefront auth-client (Task A5a)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('detects API configuration and resolves both full URLs and same-origin /api/v1 proxy paths', () => {
    expect(isAuthApiConfigured('')).toBe(false);
    expect(isAuthApiConfigured('/api/v1')).toBe(true);
    expect(isAuthApiConfigured('https://ruvlora-api.vercel.app')).toBe(true);

    expect(resolveAuthApiUrl('/auth/login', '/api/v1/')).toBe('/api/v1/auth/login');
    expect(resolveAuthApiUrl('/auth/login', 'https://ruvlora-api.vercel.app/')).toBe(
      'https://ruvlora-api.vercel.app/auth/login',
    );
  });

  it('sends credentials: include on login, register, verify-email, and logout endpoints', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        user: {
          id: 'cust-1',
          email: 'nusrat@ruvlora.com',
          phone: '+8801712345678',
          fullName: 'Nusrat Jahan',
          role: 'customer',
          emailVerified: true,
          phoneVerified: false,
        },
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const loginRes = await loginCustomer(
      {
        identifier: '01712345678',
        password: 'Perfume2026',
        rememberMe: true,
      },
      { baseUrl: '/api/v1' },
    );

    expect(loginRes.user.email).toBe('nusrat@ruvlora.com');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/auth/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    );

    await registerCustomer(
      {
        fullName: 'Nusrat Jahan',
        email: 'nusrat@ruvlora.com',
        phone: '01712345678',
        password: 'Perfume2026',
        confirmPassword: 'Perfume2026',
        acceptTerms: true,
      },
      { baseUrl: '/api/v1' },
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/auth/register',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      }),
    );

    await verifyCustomerEmail('token_1234567890123456', { baseUrl: '/api/v1' });
    await logoutCustomer({ baseUrl: '/api/v1' });
    await logoutAllCustomerSessions({ baseUrl: '/api/v1' });
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('maps structured API error codes (EMAIL_NOT_VERIFIED, AUTH_RATE_LIMITED) to AuthApiError', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email address before signing in.',
      }),
    }) as unknown as typeof fetch;

    await expect(
      loginCustomer(
        {
          identifier: 'unverified@ruvlora.com',
          password: 'Perfume2026',
          rememberMe: false,
        },
        { baseUrl: '/api/v1' },
      ),
    ).rejects.toMatchObject({
      name: 'AuthApiError',
      statusCode: 403,
      code: 'EMAIL_NOT_VERIFIED',
    } satisfies Partial<AuthApiError>);
  });

  it('automatically performs a single silent /auth/refresh retry when GET /auth/me returns 401', async () => {
    const fetchMock = vi
      .fn()
      // 1st call: GET /auth/me -> 401 expired access cookie
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ statusCode: 401, message: 'Expired access token' }),
      })
      // 2nd call: POST /auth/refresh -> 200 rotated cookies
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ authenticated: true }),
      })
      // 3rd call: retried GET /auth/me -> 200 user profile
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          user: {
            id: 'cust-1',
            email: 'nusrat@ruvlora.com',
            phone: null,
            fullName: 'Nusrat Jahan',
            role: 'customer',
            emailVerified: true,
            phoneVerified: false,
          },
        }),
      });
    global.fetch = fetchMock as unknown as typeof fetch;

    const user = await fetchCurrentCustomer({ baseUrl: '/api/v1' });
    expect(user?.email).toBe('nusrat@ruvlora.com');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/auth/me');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/auth/refresh');
    expect(fetchMock.mock.calls[2]?.[0]).toBe('/api/v1/auth/me');
  });
});
