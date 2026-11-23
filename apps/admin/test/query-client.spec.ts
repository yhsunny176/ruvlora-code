import { describe, expect, it, vi } from 'vitest';
import { ApiError, adminApiFetch, createAdminQueryClient } from '../src/lib/query-client';
import { formatBdPhone, formatBdt } from '../src/lib/utils';

describe('adminApiFetch automatic 401 silent token refresh', () => {
  it('retries once with a refreshed Bearer token when initial response is 401', async () => {
    const refreshAccessToken = vi.fn().mockResolvedValue('fresh-jwt-token');
    const onAuthFailure = vi.fn();

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Token expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'admin-1', role: 'owner', mfaVerified: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const data = await adminApiFetch<{
      id: string;
      role: string;
      mfaVerified: boolean;
    }>('/admin/auth/me', {
      baseUrl: 'http://localhost:4000',
      fetchImpl: fetchMock,
      authAdapter: {
        getAccessToken: () => 'stale-jwt-token',
        refreshAccessToken,
        onAuthFailure,
      },
    });

    expect(data).toEqual({ id: 'admin-1', role: 'owner', mfaVerified: true });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const firstHeaders = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    const secondHeaders = new Headers(fetchMock.mock.calls[1]?.[1]?.headers);
    expect(firstHeaders.get('Authorization')).toBe('Bearer stale-jwt-token');
    expect(secondHeaders.get('Authorization')).toBe('Bearer fresh-jwt-token');
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('calls onAuthFailure and does not retry a second time if silent refresh fails', async () => {
    const refreshAccessToken = vi.fn().mockResolvedValue(null);
    const onAuthFailure = vi.fn();

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(
      adminApiFetch('/admin/orders', {
        baseUrl: 'http://localhost:4000',
        fetchImpl: fetchMock,
        authAdapter: {
          getAccessToken: () => 'expired-token',
          refreshAccessToken,
          onAuthFailure,
        },
      }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'AUTH_REFRESH_FAILED',
      retriedAfterRefresh: true,
    });

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
  });

  it('stops after a single retry and triggers onAuthFailure if retried request still returns 401', async () => {
    const refreshAccessToken = vi.fn().mockResolvedValue('still-invalid-token');
    const onAuthFailure = vi.fn();

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    await expect(
      adminApiFetch('/admin/orders', {
        baseUrl: 'http://localhost:4000',
        fetchImpl: fetchMock,
        authAdapter: {
          getAccessToken: () => 'expired-token',
          refreshAccessToken,
          onAuthFailure,
        },
      }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED_AFTER_REFRESH',
      retriedAfterRefresh: true,
    });

    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
  });
});

describe('createAdminQueryClient retry policy & BDT/Phone utilities', () => {
  it('allows one retry for an un-retried 401 ApiError and blocks retries for 403/404 or already-retried 401s', () => {
    const client = createAdminQueryClient();
    const retryFn = client.getDefaultOptions().queries?.retry;
    expect(typeof retryFn).toBe('function');

    if (typeof retryFn === 'function') {
      const fresh401 = new ApiError(401, 'Unauthorized', {
        retriedAfterRefresh: false,
      });
      const retried401 = new ApiError(401, 'Unauthorized', {
        retriedAfterRefresh: true,
      });
      const forbidden403 = new ApiError(403, 'Forbidden');

      expect(retryFn(0, fresh401)).toBe(true);
      expect(retryFn(1, fresh401)).toBe(false);
      expect(retryFn(0, retried401)).toBe(false);
      expect(retryFn(0, forbidden403)).toBe(false);
    }
  });

  it('formats BDT currency and Bangladesh phone numbers per SPEC-admin-pages §3', () => {
    expect(formatBdt(1250)).toBe('৳1,250');
    expect(formatBdt('16580')).toBe('৳16,580');
    expect(formatBdPhone('01712345678')).toEqual({
      display: '+880 1712-345678',
      telHref: 'tel:+8801712345678',
    });
  });
});
