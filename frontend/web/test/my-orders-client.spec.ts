import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthApiError, cancelMyOrder, fetchMyOrder, fetchMyOrders } from '@/lib/auth-client';

const summary = {
  orderNumber: 'RL-20261209-AB12',
  status: 'pending',
  createdAt: '2026-12-09T10:00:00.000Z',
  totalAmount: 2570,
  itemCount: 1,
  canCancel: true,
};

const reply = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('My Orders client', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('lists orders with credentials and refreshes the session once on 401', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(401, { message: 'expired' }))
      .mockResolvedValueOnce(reply(200, { authenticated: true }))
      .mockResolvedValueOnce(reply(200, { orders: [summary] }));
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(fetchMyOrders({ baseUrl: '/api/v1' })).resolves.toEqual([summary]);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      '/api/v1/account/orders',
      '/api/v1/auth/refresh',
      '/api/v1/account/orders',
    ]);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ credentials: 'include' });
  });

  it('rejects a malformed response instead of rendering it', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(
        reply(200, { orders: [{ ...summary, status: 'hacked' }] }),
      ) as unknown as typeof fetch;
    await expect(fetchMyOrders({ baseUrl: '/api/v1' })).rejects.toBeInstanceOf(AuthApiError);
  });

  it('encodes the order number in the URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(404, { message: 'Order not found.' }));
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(fetchMyOrder('../../admin/orders', { baseUrl: '/api/v1' })).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/account/orders/..%2F..%2Fadmin%2Forders');
  });

  it('posts a trimmed reason, or an empty body when there is none', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(200, { status: 'cancelled' }));
    global.fetch = fetchMock as unknown as typeof fetch;

    await cancelMyOrder('RL-20261209-AB12', '  wrong size  ', { baseUrl: '/api/v1' });
    await cancelMyOrder('RL-20261209-AB12', '   ', { baseUrl: '/api/v1' });

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/account/orders/RL-20261209-AB12/cancel');
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ reason: 'wrong size' }),
    });
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ body: '{}' });
  });

  it('surfaces the 409 "already confirmed" message without retrying', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      reply(409, {
        code: 'ORDER_NOT_CANCELLABLE',
        message: 'This order has already been confirmed.',
      }),
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(
      cancelMyOrder('RL-20261209-AB12', '', { baseUrl: '/api/v1' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'ORDER_NOT_CANCELLABLE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
