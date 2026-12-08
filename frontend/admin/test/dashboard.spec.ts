import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminOrderListItem, DashboardSummary } from '@ruvlora/shared';
import {
  dashboardOrderExportRows,
  formatDashDate,
  formatPendingAge,
  getDashboardSummary,
} from '@/lib/dashboard';
import * as queryClient from '@/lib/query-client';

afterEach(() => vi.restoreAllMocks());

describe('formatPendingAge', () => {
  const now = new Date('2026-12-05T12:00:00.000Z');

  it('uses minutes, hours or days', () => {
    expect(formatPendingAge('2026-12-05T11:18:00.000Z', now)).toBe('42m');
    expect(formatPendingAge('2026-12-04T18:00:00.000Z', now)).toBe('18h');
    expect(formatPendingAge('2026-12-02T10:00:00.000Z', now)).toBe('3d');
  });

  it('never shows less than a minute or a negative age', () => {
    expect(formatPendingAge('2026-12-05T11:59:50.000Z', now)).toBe('1m');
    expect(formatPendingAge('2026-12-05T12:05:00.000Z', now)).toBe('1m');
  });
});

describe('formatDashDate', () => {
  it('is dd/mm/yy in Dhaka time', () => {
    // 20:30 UTC on 4 Dec is 02:30 on 5 Dec in Dhaka.
    expect(formatDashDate('2026-12-04T20:30:00.000Z')).toBe('05/12/26');
  });
});

describe('dashboardOrderExportRows', () => {
  const order: AdminOrderListItem = {
    id: 'o1',
    orderNumber: 'RL-20261205-AB12',
    customerName: 'Rahim Uddin',
    customerEmail: null,
    customerPhone: '01712345678',
    items: [{ productName: 'Rayhaan Lion', variantLabel: '100 ml', quantity: 1 }],
    itemCount: 1,
    totalQuantity: 1,
    subtotalAmount: 3500,
    discountTotal: 0,
    deliveryCharge: 80,
    totalAmount: 3580,
    shippingMethod: 'Inside Dhaka',
    status: 'pending',
    source: 'whatsapp',
    createdAt: '2026-12-05T04:00:00.000Z',
  };

  it('has the dashboard table columns plus the total', () => {
    expect(dashboardOrderExportRows([order])).toEqual([
      {
        'Order ID': 'RL-20261205-AB12',
        Date: '05/12/26',
        Name: 'Rahim Uddin',
        Phone: '01712345678',
        'Order Method': 'WhatsApp',
        Status: 'Pending',
        'Total (BDT)': 3580,
      },
    ]);
  });
});

describe('getDashboardSummary', () => {
  const summary: DashboardSummary = {
    range: 'today',
    from: '2026-12-05',
    to: '2026-12-05',
    orders: 0,
    statusCounts: {
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      returned: 0,
      cancelled: 0,
    },
    customers: 0,
    cancelRate: null,
    returnRate: null,
    actions: {
      pending: 0,
      oldestPendingAt: null,
      awaitingShipment: 0,
      hasOrders: false,
      lowStock: 0,
      outOfStock: 0,
    },
    topProducts: [],
    topBrands: [],
    lowStock: [],
  };

  it('requests the range and parses the reply (no revenue for staff)', async () => {
    const fetchSpy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue(summary);
    await expect(getDashboardSummary('today')).resolves.toEqual(summary);
    expect(fetchSpy).toHaveBeenCalledWith('/admin/dashboard/summary?range=today');
  });

  it('rejects an unexpected reply', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({ orders: 'x' });
    await expect(getDashboardSummary('7d')).rejects.toThrow(/unexpected format/);
  });
});
