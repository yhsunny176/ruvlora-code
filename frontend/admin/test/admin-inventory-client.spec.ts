import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminInventoryList } from '@ruvlora/shared';
import {
  adjustInventory,
  buildInventoryLogSearch,
  buildInventorySearch,
  inventoryLogHref,
  listInventoryLogs,
  parseInventoryLogUrl,
  listInventory,
  planAdjustment,
} from '@/lib/admin-inventory-client';
import * as queryClient from '@/lib/query-client';

afterEach(() => vi.restoreAllMocks());

describe('buildInventorySearch', () => {
  it('sends only what is set', () => {
    expect(buildInventorySearch({ stock: 'attention', page: 1, limit: 20 })).toBe(
      '?stock=attention&page=1&limit=20',
    );
    expect(buildInventorySearch({ stock: 'all', search: '  oud ', page: 2, limit: 20 })).toBe(
      '?stock=all&search=oud&page=2&limit=20',
    );
  });
});

describe('planAdjustment', () => {
  const base = { currentStock: 4, quantity: '3', note: 'New shipment' };

  it('restock adds units', () => {
    expect(planAdjustment({ ...base, changeType: 'manual_restock', direction: 'remove' })).toEqual({
      ok: true,
      quantityChange: 3,
      newStock: 7,
    });
  });

  it('damage write-off always removes units', () => {
    expect(planAdjustment({ ...base, changeType: 'damage_writeoff', direction: 'add' })).toEqual({
      ok: true,
      quantityChange: -3,
      newStock: 1,
    });
  });

  it('a manual adjustment follows the chosen direction', () => {
    const plan = planAdjustment({ ...base, changeType: 'manual_adjustment', direction: 'remove' });
    expect(plan).toMatchObject({ ok: true, quantityChange: -3, newStock: 1 });
  });

  it('rejects a quantity that is not a whole number above zero', () => {
    for (const quantity of ['', '0', '-2', '1.5', 'abc']) {
      const plan = planAdjustment({
        ...base,
        quantity,
        changeType: 'manual_restock',
        direction: 'add',
      });
      expect(plan).toEqual({ ok: false, field: 'quantity', message: expect.any(String) });
    }
  });

  it('refuses to take stock below zero', () => {
    const plan = planAdjustment({
      ...base,
      quantity: '5',
      changeType: 'damage_writeoff',
      direction: 'remove',
    });
    expect(plan).toEqual({ ok: false, field: 'quantity', message: 'Only 4 in stock.' });
  });

  it('requires a note', () => {
    const plan = planAdjustment({
      ...base,
      note: ' a ',
      changeType: 'manual_restock',
      direction: 'add',
    });
    expect(plan).toEqual({ ok: false, field: 'note', message: expect.any(String) });
  });
});

describe('API calls', () => {
  const list: AdminInventoryList = {
    items: [
      {
        variantId: 'v1',
        sku: 'RL-1',
        volumeMl: 100,
        stockQuantity: 0,
        lowStockThreshold: 5,
        level: 'out',
        isActive: true,
        productId: 'p1',
        productName: 'Oud Royale',
        productSlug: 'oud-royale',
        brandName: null,
        imageUrl: null,
      },
    ],
    counts: { all: 1, low: 0, out: 1 },
    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
  };

  it('parses the stock list', async () => {
    const fetchSpy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue(list);
    await expect(listInventory({ stock: 'out', page: 1, limit: 20 })).resolves.toEqual(list);
    expect(fetchSpy).toHaveBeenCalledWith('/admin/inventory?stock=out&page=1&limit=20');
  });

  it('throws a readable error on an unexpected payload', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({ items: 'nope' });
    await expect(listInventory({ stock: 'all', page: 1, limit: 20 })).rejects.toThrow(
      /unexpected format/,
    );
  });

  it('posts an adjustment with the trimmed note', async () => {
    const fetchSpy = vi
      .spyOn(queryClient, 'adminApiFetch')
      .mockResolvedValue({ variantId: 'v1', sku: 'RL-1', previousStock: 0, newStock: 6 });
    await adjustInventory({
      variantId: 'v1',
      quantityChange: 6,
      changeType: 'manual_restock',
      note: '  Shipment  ',
    });
    expect(fetchSpy).toHaveBeenCalledWith('/admin/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify({
        variantId: 'v1',
        quantityChange: 6,
        changeType: 'manual_restock',
        note: 'Shipment',
      }),
    });
  });
});

describe('stock history URL', () => {
  const variantId = '123e4567-e89b-12d3-a456-426614174000';

  it('reads valid filters and drops invalid ones', () => {
    expect(
      parseInventoryLogUrl(
        new URLSearchParams(`variantId=${variantId}&type=manual_restock&q= oud &from=2026-12-01`),
      ),
    ).toEqual({
      variantId,
      changeType: 'manual_restock',
      search: 'oud',
      from: '2026-12-01',
      to: undefined,
    });
    expect(
      parseInventoryLogUrl(new URLSearchParams('variantId=abc&type=nope&from=12/01/2026')),
    ).toEqual({
      variantId: undefined,
      changeType: undefined,
      search: undefined,
      from: undefined,
      to: undefined,
    });
  });

  it('swaps a reversed date range', () => {
    const parsed = parseInventoryLogUrl(new URLSearchParams('from=2026-12-05&to=2026-12-01'));
    expect(parsed).toMatchObject({ from: '2026-12-01', to: '2026-12-05' });
  });

  it('round-trips through the href', () => {
    const filters = { variantId, changeType: 'order_reserved' as const, from: '2026-12-01' };
    const href = inventoryLogHref(filters);
    expect(href).toBe(`/inventory/logs?variantId=${variantId}&type=order_reserved&from=2026-12-01`);
    expect(parseInventoryLogUrl(new URL(href, 'http://x').searchParams)).toMatchObject(filters);
    expect(inventoryLogHref({})).toBe('/inventory/logs');
  });

  it('builds the API query with the API names', () => {
    expect(
      buildInventoryLogSearch({ changeType: 'damage_writeoff', search: 'x', page: 2, limit: 30 }),
    ).toBe('?changeType=damage_writeoff&search=x&page=2&limit=30');
  });

  it('parses the log list', async () => {
    const payload = {
      items: [],
      totals: { entries: 0, unitsIn: 0, unitsOut: 0, manual: 0 },
      meta: { page: 1, limit: 30, total: 0, totalPages: 0 },
    };
    const fetchSpy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue(payload);
    await expect(listInventoryLogs({ page: 1, limit: 30 })).resolves.toEqual(payload);
    expect(fetchSpy).toHaveBeenCalledWith('/admin/inventory/logs?page=1&limit=30');
  });
});
