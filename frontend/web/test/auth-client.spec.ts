import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type AuthApiError,
  fetchCurrentCustomer,
  isAuthApiConfigured,
  loginCustomer,
  logoutAllCustomerSessions,
  logoutCustomer,
  registerCustomer,
  resolveAuthApiUrl,
  updateCustomerProfile,
  verifyCustomerEmail,
} from '@/lib/auth-client';

const SAMPLE_USER = {
  id: 'cust-1',
  email: 'nusrat@ruvlora.com',
  phone: null,
  fullName: 'Nusrat Jahan',
  role: 'customer',
  emailVerified: true,
  phoneVerified: false,
};

function sessionHint(access: boolean, refresh: boolean) {
  return { ok: true, status: 200, json: async () => ({ access, refresh }) };
}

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
      // GET /auth/session -> both cookies present
      .mockResolvedValueOnce(sessionHint(true, true))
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
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      '/api/v1/auth/session',
      '/api/v1/auth/me',
      '/api/v1/auth/refresh',
      '/api/v1/auth/me',
    ]);
  });

  it('a guest with no session cookies gets null from /auth/session alone (no 401 probe)', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(sessionHint(false, false));
    global.fetch = fetchMock as unknown as typeof fetch;

    expect(await fetchCurrentCustomer({ baseUrl: '/api/v1' })).toBeNull();
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual(['/api/v1/auth/session']);
  });

  it('refreshes first when only the refresh cookie is left, so /auth/me never 401s', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(sessionHint(false, true))
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ authenticated: true }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ user: SAMPLE_USER }) });
    global.fetch = fetchMock as unknown as typeof fetch;

    expect((await fetchCurrentCustomer({ baseUrl: '/api/v1' }))?.id).toBe('cust-1');
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      '/api/v1/auth/session',
      '/api/v1/auth/refresh',
      '/api/v1/auth/me',
    ]);
  });

  it('returns null when only the refresh cookie is left and the refresh is rejected', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(sessionHint(false, true))
      .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ statusCode: 401 }) });
    global.fetch = fetchMock as unknown as typeof fetch;

    expect(await fetchCurrentCustomer({ baseUrl: '/api/v1' })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falls back to /auth/me when /auth/session is unavailable (older API)', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ statusCode: 404 }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ user: SAMPLE_USER }) });
    global.fetch = fetchMock as unknown as typeof fetch;

    expect((await fetchCurrentCustomer({ baseUrl: '/api/v1' }))?.id).toBe('cust-1');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/auth/me');
  });

  it('sends PATCH /auth/profile with credentials and retries once after a silent refresh on 401', async () => {
    const updatedUser = {
      id: 'cust-1',
      email: 'nusrat@ruvlora.com',
      phone: '+8801912345678',
      fullName: 'Nusrat Jahan Rahman',
      role: 'customer',
      emailVerified: true,
      phoneVerified: false,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ statusCode: 401, message: 'Expired access token' }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ authenticated: true }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ user: updatedUser }) });
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await updateCustomerProfile(
      { fullName: 'Nusrat Jahan Rahman', phone: '01912345678' },
      { baseUrl: '/api/v1' },
    );

    expect(res.user.fullName).toBe('Nusrat Jahan Rahman');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/auth/profile');
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify({ fullName: 'Nusrat Jahan Rahman', phone: '01912345678' }),
    });
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/auth/refresh');
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: 'PATCH' });
  });

  it('surfaces 409 PHONE_IN_USE from PATCH /auth/profile without retrying', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        statusCode: 409,
        code: 'PHONE_IN_USE',
        message: 'This phone number is already linked to another Ruvlora account.',
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      updateCustomerProfile({ fullName: 'Nusrat', phone: '01712345678' }, { baseUrl: '/api/v1' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'PHONE_IN_USE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
