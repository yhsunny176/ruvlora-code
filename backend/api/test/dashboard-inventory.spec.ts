import 'reflect-metadata';
import {
  AdminInventoryListSchema,
  AdminInventoryLogListSchema,
  DashboardSummarySchema,
} from '@ruvlora/shared';
import {
  buildDashboardSummary,
  type DashboardRawData,
} from '../src/modules/dashboard/dashboard.mappers';
import { DashboardController } from '../src/modules/dashboard/dashboard.controller';
import { DashboardService } from '../src/modules/dashboard/dashboard.service';
import { InventoryController } from '../src/modules/inventory/inventory.controller';
import { InventoryService, toInventoryLogItem } from '../src/modules/inventory/inventory.service';
import { ROLES_KEY } from '../src/modules/auth/roles.decorator';
import { db } from '../src/database';

const raw = (overrides: Partial<DashboardRawData> = {}): DashboardRawData => ({
  statusRows: [
    { status: 'pending', orders: 3, amount: '3000.00', customers: 3 },
    { status: 'delivered', orders: '4', amount: '8200.50', customers: 2 },
    { status: 'returned', orders: 1, amount: '1500.00', customers: 1 },
    { status: 'cancelled', orders: 2, amount: '2000.00', customers: 2 },
  ],
  customers: 6,
  actions: {
    pending: 5,
    oldestPendingAt: new Date('2026-12-04T03:00:00.000Z'),
    awaitingShipment: 2,
    hasOrders: true,
    lowStock: 3,
    outOfStock: 1,
  },
  topProducts: [{ id: 'p1', name: 'Oud Royale', units: '7' }],
  topBrands: [{ id: 'b1', name: 'Rayhaan', units: 9 }],
  lowStock: [
    {
      variantId: 'v1',
      sku: 'RL-1',
      productName: 'Oud Royale',
      volumeMl: 50,
      stockQuantity: 0,
      lowStockThreshold: 5,
    },
    {
      variantId: 'v2',
      sku: 'RL-2',
      productName: 'Amber',
      volumeMl: 100,
      stockQuantity: 2,
      lowStockThreshold: 5,
    },
  ],
  ...overrides,
});

const dates = { range: '7d' as const, from: '2026-11-29', to: '2026-12-05' };

describe('buildDashboardSummary', () => {
  it('counts orders by status, filling missing statuses with zero', () => {
    const summary = buildDashboardSummary(dates, raw(), true);
    expect(summary.orders).toBe(10);
    expect(summary.statusCounts).toEqual({
      pending: 3,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 4,
      returned: 1,
      cancelled: 2,
    });
    expect(summary.customers).toBe(6);
    expect(DashboardSummarySchema.safeParse(summary).success).toBe(true);
  });

  it('revenue is delivered totals only, for owner/manager', () => {
    expect(buildDashboardSummary(dates, raw(), true).revenue).toBe(8200.5);
  });

  it('omits revenue entirely for staff', () => {
    const summary = buildDashboardSummary(dates, raw(), false);
    expect('revenue' in summary).toBe(false);
    expect(DashboardSummarySchema.safeParse(summary).success).toBe(true);
  });

  it('computes cancel and return rates, null with no data', () => {
    const summary = buildDashboardSummary(dates, raw(), true);
    expect(summary.cancelRate).toBeCloseTo(0.2);
    expect(summary.returnRate).toBeCloseTo(0.2);

    const empty = buildDashboardSummary(dates, raw({ statusRows: [], customers: 0 }), true);
    expect(empty.orders).toBe(0);
    expect(empty.cancelRate).toBeNull();
    expect(empty.returnRate).toBeNull();
    expect(empty.revenue).toBe(0);
  });

  it('serialises the oldest pending time and stock levels', () => {
    const summary = buildDashboardSummary(dates, raw(), true);
    expect(summary.actions.oldestPendingAt).toBe('2026-12-04T03:00:00.000Z');
    expect(summary.lowStock.map((item) => item.level)).toEqual(['out', 'low']);
    expect(summary.topProducts).toEqual([{ id: 'p1', name: 'Oud Royale', units: 7 }]);

    const none = buildDashboardSummary(
      dates,
      raw({ actions: { ...raw().actions, oldestPendingAt: null } }),
      true,
    );
    expect(none.actions.oldestPendingAt).toBeNull();
  });
});

describe('DashboardService.getSummary', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reads everything from one statement (one pooled connection)', async () => {
    const execute = jest.spyOn(db, 'execute').mockResolvedValue({
      rows: [
        {
          statusRows: [{ status: 'delivered', orders: 2, amount: '5000.00' }],
          customers: 2,
          actions: {
            pending: 1,
            oldestPendingAt: '2026-12-05T01:00:00.123+00:00',
            awaitingShipment: 0,
            hasOrders: true,
            lowStock: 1,
            outOfStock: 0,
          },
          topProducts: [{ id: 'p1', name: 'Oud', units: 2 }],
          topBrands: [],
          lowStock: [],
        },
      ],
    } as never);
    const select = jest.spyOn(db, 'select');

    const summary = await new DashboardService().getSummary(
      '7d',
      true,
      new Date('2026-12-05T06:00:00.000Z'),
    );

    expect(execute).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
    expect(summary).toMatchObject({
      from: '2026-11-29',
      to: '2026-12-05',
      orders: 2,
      revenue: 5000,
      actions: { pending: 1, oldestPendingAt: '2026-12-05T01:00:00.123Z', hasOrders: true },
    });
    expect(DashboardSummarySchema.safeParse(summary).success).toBe(true);
  });

  it('copes with an empty result', async () => {
    jest.spyOn(db, 'execute').mockResolvedValue({ rows: [] } as never);
    const summary = await new DashboardService().getSummary('today', false);
    expect(summary.orders).toBe(0);
    expect(summary.actions.hasOrders).toBe(false);
    expect('revenue' in summary).toBe(false);
  });
});

describe('role guards', () => {
  const rolesOf = (target: object, method: string) =>
    Reflect.getMetadata(ROLES_KEY, (target as Record<string, object>)[method]) ??
    Reflect.getMetadata(ROLES_KEY, (target as { constructor: object }).constructor);

  it('dashboard summary is open to every admin role but not customers', () => {
    const roles = rolesOf(DashboardController.prototype, 'summary');
    expect(roles).toEqual(['owner', 'manager', 'staff']);
  });

  it('inventory stock list is open to every admin role', () => {
    expect(rolesOf(InventoryController.prototype, 'listStock')).toEqual([
      'owner',
      'manager',
      'staff',
    ]);
  });

  it('only owner/manager receive revenue', async () => {
    const service = { getSummary: jest.fn().mockResolvedValue({}) };
    const controller = new DashboardController(service as never);
    await controller.summary({ range: 'today' }, { role: 'staff' } as never);
    await controller.summary({ range: 'today' }, { role: 'manager' } as never);
    await controller.summary({ range: 'today' }, { role: 'owner' } as never);
    expect(service.getSummary.mock.calls.map((call) => call[1])).toEqual([false, true, true]);
  });
});

describe('InventoryService.listStock', () => {
  afterEach(() => jest.restoreAllMocks());

  function mockSelects(results: unknown[]): jest.SpyInstance {
    let call = 0;
    return jest.spyOn(db, 'select').mockImplementation((() => {
      const result = results[call++];
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'innerJoin', 'leftJoin', 'where', 'orderBy', 'limit', 'offset'])
        c[m] = () => c;
      c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return c;
    }) as never);
  }

  it('maps rows with a stock level, counts and paging', async () => {
    mockSelects([
      [
        {
          variantId: 'v1',
          sku: 'RL-1',
          volumeMl: 50,
          stockQuantity: 0,
          lowStockThreshold: 5,
          isActive: true,
          productId: 'p1',
          productName: 'Oud Royale',
          productSlug: 'oud-royale',
          brandName: 'Rayhaan',
          imageUrl: null,
        },
      ],
      [{ total: 41, all: 120, low: 30, out: 11 }],
    ]);

    const result = await new InventoryService().listStock({
      stock: 'attention',
      page: 1,
      limit: 30,
    });

    expect(result.items[0]?.level).toBe('out');
    expect(result.counts).toEqual({ all: 120, low: 30, out: 11 });
    expect(result.meta).toEqual({ page: 1, limit: 30, total: 41, totalPages: 2 });
    expect(AdminInventoryListSchema.safeParse(result).success).toBe(true);
  });
});

describe('toInventoryLogItem', () => {
  const base = {
    id: 'l1',
    variantId: 'v1',
    quantityChange: -2,
    previousStock: 5,
    newStock: 3,
    referenceId: 'ref-1',
    note: null,
    createdAt: new Date('2026-12-05T04:00:00.000Z'),
    sku: 'RL-1',
    volumeMl: 100,
    productId: 'p1',
    productName: 'Oud Royale',
    orderNumber: 'RL-20261205-AB12',
    adminName: 'Sani',
  };

  it('links order-driven rows to the order', () => {
    const item = toInventoryLogItem({ ...base, changeType: 'order_reserved' });
    expect(item.reference).toEqual({ kind: 'order', id: 'ref-1', orderNumber: 'RL-20261205-AB12' });
    expect(item.createdAt).toBe('2026-12-05T04:00:00.000Z');
  });

  it('links manual rows to the admin who made them', () => {
    const item = toInventoryLogItem({ ...base, changeType: 'manual_restock', quantityChange: 4 });
    expect(item.reference).toEqual({ kind: 'admin', id: 'ref-1', name: 'Sani' });
  });

  it('has no reference without a reference id or for unknown types', () => {
    expect(
      toInventoryLogItem({ ...base, changeType: 'manual_restock', referenceId: null }).reference,
    ).toBeNull();
    expect(toInventoryLogItem({ ...base, changeType: 'legacy_sync' }).reference).toBeNull();
  });
});

describe('InventoryService.listLogs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns parsed rows, totals and paging', async () => {
    let call = 0;
    const results: unknown[] = [
      [
        {
          id: 'l1',
          variantId: 'v1',
          changeType: 'order_cancelled_restock',
          quantityChange: 2,
          previousStock: 1,
          newStock: 3,
          referenceId: 'o1',
          note: 'Order cancelled',
          createdAt: '2026-12-05 04:00:00+00',
          sku: 'RL-1',
          volumeMl: 100,
          productId: 'p1',
          productName: 'Oud Royale',
          orderNumber: 'RL-1',
          adminName: null,
        },
      ],
      [{ entries: 31, unitsIn: '40', unitsOut: 12, manual: 3 }],
    ];
    jest.spyOn(db, 'select').mockImplementation((() => {
      const result = results[call++];
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'innerJoin', 'leftJoin', 'where', 'orderBy', 'limit', 'offset'])
        c[m] = () => c;
      c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return c;
    }) as never);

    const result = await new InventoryService().listLogs({ page: 1, limit: 30 });
    expect(result.totals).toEqual({ entries: 31, unitsIn: 40, unitsOut: 12, manual: 3 });
    expect(result.meta).toEqual({ page: 1, limit: 30, total: 31, totalPages: 2 });
    expect(result.items[0]?.createdAt).toBe('2026-12-05T04:00:00.000Z');
    expect(AdminInventoryLogListSchema.safeParse(result).success).toBe(true);
  });
});
