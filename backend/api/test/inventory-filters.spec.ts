import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import {
  AdjustInventoryDtoSchema,
  InventoryService,
  toInventoryLogItem,
} from '../src/modules/inventory/inventory.service';
import { db } from '../src/database';

/** PR-11: the stock tabs and searches are SQL, so render the WHERE clause and check it. */
const dialect = new PgDialect();
const render = (where: unknown) => (where === undefined ? null : dialect.sqlToQuery(where as SQL));

/** A drizzle-like chain: every call returns itself, `where` is recorded, awaiting gives `result`. */
function chain(result: unknown, wheres: unknown[]) {
  const c: object = new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (prop === 'then') return (ok: (v: unknown) => void) => ok(result);
        if (prop === 'where') return (w: unknown) => (wheres.push(w), c);
        return () => c;
      },
    },
  );
  return c;
}

describe('InventoryService stock-list filters', () => {
  const service = new InventoryService();
  let wheres: unknown[];

  beforeEach(() => {
    wheres = [];
    jest
      .spyOn(db, 'select')
      .mockImplementationOnce(() => chain([], wheres))
      .mockImplementationOnce(() => chain([], wheres));
  });
  afterEach(() => jest.restoreAllMocks());

  const listWhere = async (stock: string, search?: string) => {
    await service.listStock({ page: 1, limit: 20, stock, search } as never);
    return render(wheres[0]);
  };

  it('attention tab: at or below the low-stock threshold (low + out)', async () => {
    expect((await listWhere('attention'))!.sql).toMatch(
      /"stock_quantity" <= "product_variants"\."low_stock_threshold"/,
    );
  });

  it('low tab: above zero and at or below the threshold', async () => {
    const q = (await listWhere('low'))!.sql;
    expect(q).toMatch(/"stock_quantity" > 0 and .*"stock_quantity" <= .*"low_stock_threshold"/);
  });

  it('out tab: zero or less', async () => {
    expect((await listWhere('out'))!.sql).toMatch(/"stock_quantity" <= 0/);
  });

  it('in tab: above the threshold', async () => {
    expect((await listWhere('in'))!.sql).toMatch(
      /"stock_quantity" > "product_variants"\."low_stock_threshold"/,
    );
  });

  it('all tab with no search: no filter at all', async () => {
    expect(await listWhere('all')).toBeNull();
  });

  it('search escapes LIKE wildcards so "50%_off" matches literally', async () => {
    const q = (await listWhere('all', '  50%_off\\x  '))!;
    expect(q.params).toEqual(['%50\\%\\_off\\\\x%', '%50\\%\\_off\\\\x%', '%50\\%\\_off\\\\x%']);
  });

  it('blank search is ignored', async () => {
    expect(await listWhere('all', '   ')).toBeNull();
  });

  it('empty count row gives zeros, not NaN', async () => {
    const result = await service.listStock({ page: 1, limit: 20, stock: 'all' } as never);
    expect(result.counts).toEqual({ all: 0, low: 0, out: 0 });
    expect(result.meta).toEqual({ page: 1, limit: 20, total: 0, totalPages: 0 });
  });
});

describe('InventoryService log filters', () => {
  const service = new InventoryService();
  let wheres: unknown[];

  beforeEach(() => {
    wheres = [];
    jest
      .spyOn(db, 'select')
      .mockImplementationOnce(() => chain([], wheres))
      .mockImplementationOnce(() => chain([], wheres));
  });
  afterEach(() => jest.restoreAllMocks());

  it('no filters: no WHERE, zero totals', async () => {
    const result = await service.listLogs({ page: 1, limit: 20 } as never);
    expect(render(wheres[0])).toBeNull();
    expect(result.totals).toEqual({ entries: 0, unitsIn: 0, unitsOut: 0, manual: 0 });
  });

  it('search covers SKU, product name and order number, escaped', async () => {
    await service.listLogs({ page: 1, limit: 20, search: 'RV-1_' } as never);
    const q = render(wheres[0])!;
    expect(q.sql).toMatch(/"sku" ilike .*"name" ilike .*"order_number" ilike/);
    expect(q.params).toEqual(['%RV-1\\_%', '%RV-1\\_%', '%RV-1\\_%']);
  });

  it('variant, change type and Dhaka day range all apply together', async () => {
    await service.listLogs({
      page: 1,
      limit: 20,
      variantId: '123e4567-e89b-12d3-a456-426614174020',
      changeType: 'order_reserved',
      from: '2026-12-01',
      to: '2026-12-01',
    } as never);
    const q = render(wheres[0])!;
    expect(q.params).toEqual([
      '123e4567-e89b-12d3-a456-426614174020',
      'order_reserved',
      // Dhaka is UTC+6: 1 Dec 00:00 Dhaka = 30 Nov 18:00 UTC, end is exclusive next day.
      '2026-11-30T18:00:00.000Z',
      '2026-12-01T18:00:00.000Z',
    ]);
    expect(q.sql).toMatch(/"created_at" >= .* and .*"created_at" < /);
  });
});

describe('Inventory adjust schema and log rows', () => {
  const base = {
    variantId: '123e4567-e89b-12d3-a456-426614174020',
    changeType: 'manual_restock',
    note: 'Shipment',
  };

  it('refuses a zero, fractional or note-less adjustment', () => {
    expect(AdjustInventoryDtoSchema.safeParse({ ...base, quantityChange: 0 }).success).toBe(false);
    expect(AdjustInventoryDtoSchema.safeParse({ ...base, quantityChange: 1.5 }).success).toBe(
      false,
    );
    expect(
      AdjustInventoryDtoSchema.safeParse({ ...base, quantityChange: 3, note: 'x' }).success,
    ).toBe(false);
    expect(AdjustInventoryDtoSchema.safeParse({ ...base, quantityChange: -3 }).success).toBe(true);
  });

  const row = {
    id: 'l1',
    variantId: 'v1',
    quantityChange: -1,
    previousStock: 2,
    newStock: 1,
    note: null,
    createdAt: '2026-12-01T10:00:00Z',
    sku: 'RV-1',
    volumeMl: 100,
    productId: 'p1',
    productName: 'Lion',
    orderNumber: 'RV-1001',
    adminName: 'Sani',
  };

  it('order rows link the order, manual rows the admin, rows without a reference neither', () => {
    expect(
      toInventoryLogItem({ ...row, changeType: 'order_reserved', referenceId: 'o1' }).reference,
    ).toEqual({ kind: 'order', id: 'o1', orderNumber: 'RV-1001' });
    expect(
      toInventoryLogItem({ ...row, changeType: 'manual_restock', referenceId: 'a1' }).reference,
    ).toEqual({ kind: 'admin', id: 'a1', name: 'Sani' });
    expect(
      toInventoryLogItem({ ...row, changeType: 'order_reserved', referenceId: null }).reference,
    ).toBeNull();
    expect(
      toInventoryLogItem({ ...row, changeType: 'order_reserved', referenceId: 'o1' }).createdAt,
    ).toBe('2026-12-01T10:00:00.000Z');
  });
});
