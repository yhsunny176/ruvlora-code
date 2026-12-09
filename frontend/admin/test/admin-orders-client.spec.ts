import { afterEach, describe, expect, it, vi } from 'vitest';
import * as queryClient from '@/lib/query-client';
import {
  AdminOrdersDataError,
  buildOrderListSearch,
  getAdminOrder,
  listAdminOrders,
  updateAdminOrderStatus,
} from '@/lib/admin-orders-client';

const uuid = '123e4567-e89b-12d3-a456-426614174000';

const listResponse = {
  items: [
    {
      id: uuid,
      orderNumber: 'RL-20261130-AB12',
      customerName: 'Rahim Uddin',
      customerEmail: null,
      customerPhone: '01712345678',
      items: [{ productName: 'Rayhaan Lion', variantLabel: '100 ml', quantity: 2 }],
      itemCount: 1,
      totalQuantity: 2,
      subtotalAmount: 5000,
      discountTotal: 250,
      deliveryCharge: 70,
      totalAmount: 4820,
      shippingMethod: 'Inside Dhaka',
      status: 'pending',
      source: 'web',
      createdAt: '2026-11-30T10:00:00.000Z',
    },
  ],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
  statusCounts: {
    all: 1,
    pending: 1,
    confirmed: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    returned: 0,
    cancelled: 0,
  },
};

afterEach(() => vi.restoreAllMocks());

describe('buildOrderListSearch', () => {
  it('returns an empty string for default filters', () => {
    expect(buildOrderListSearch({})).toBe('');
    expect(buildOrderListSearch({ page: 1, sort: 'newest' })).toBe('');
  });

  it('serialises filters the API understands', () => {
    expect(
      buildOrderListSearch({
        q: '017',
        status: ['cancelled', 'returned'],
        from: '2026-11-01',
        to: '2026-11-30',
        page: 2,
        sort: 'total_desc',
        risk: 'unchecked',
      }),
    ).toBe(
      '?q=017&status=cancelled%2Creturned&from=2026-11-01&to=2026-11-30&page=2&sort=total_desc&risk=unchecked',
    );
  });
});

describe('listAdminOrders', () => {
  it('calls the list endpoint and returns parsed data', async () => {
    const fetchSpy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue(listResponse);
    const result = await listAdminOrders({ status: ['pending'] });
    expect(fetchSpy).toHaveBeenCalledWith('/admin/orders?status=pending');
    expect(result.items[0]?.orderNumber).toBe('RL-20261130-AB12');
  });

  it('rejects malformed data with a readable error', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({ ...listResponse, items: [{}] });
    await expect(listAdminOrders()).rejects.toThrow(AdminOrdersDataError);
    await expect(listAdminOrders()).rejects.toThrow(/order list in an unexpected format/);
  });
});

describe('order detail and status', () => {
  it('rejects a detail that does not match the schema', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({ id: uuid });
    await expect(getAdminOrder(uuid)).rejects.toThrow(AdminOrdersDataError);
  });

  it('sends a status change as PATCH with the note', async () => {
    const fetchSpy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({});
    await updateAdminOrderStatus(uuid, { status: 'confirmed', note: 'Confirmed by phone' });
    expect(fetchSpy).toHaveBeenCalledWith(`/admin/orders/${uuid}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed', note: 'Confirmed by phone' }),
    });
  });
});
