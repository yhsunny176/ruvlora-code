import {
  AdminOrderListResponseSchema,
  AdminOrderListQuerySchema,
  DEFAULT_FRAUD_CHECK_SETTINGS,
} from '@ruvlora/shared';
import {
  buildStatusCounts,
  toAdminFraudCheck,
  toAdminOrderListItem,
  type AdminOrderListRow,
  type FraudCheckDbRow,
} from '../src/modules/orders/orders-admin.mappers';
import { dhakaDayRange, phoneSearchDigits } from '../src/common/search-filters';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { OrdersService } from '../src/modules/orders/orders.service';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { db } from '../src/database';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';

const orderId = '123e4567-e89b-12d3-a456-426614174000';

const row: AdminOrderListRow = {
  id: orderId,
  orderNumber: 'RL-20261130-AB12',
  customerName: 'Rahim Uddin',
  customerEmail: null,
  customerPhone: '01712345678',
  subtotalAmount: '4500.00',
  discountAmount: '100.00',
  deliveryCharge: '70.00',
  totalAmount: '4470.00',
  status: 'pending',
  source: 'web',
  createdAt: new Date('2026-11-30T04:00:00.000Z'),
  shippingMethod: 'Inside Dhaka',
  items: [
    { productName: 'Rayhaan Lion', variantLabel: '100 ml · Tester', quantity: 2 },
    { productName: 'Khamrah Qahwa', variantLabel: '100 ml', quantity: 1 },
  ],
  totalQuantity: 3,
  itemDiscount: '500.00',
};

describe('toAdminOrderListItem', () => {
  it('converts numeric strings and dates and adds item discounts to the order discount', () => {
    const item = toAdminOrderListItem(row);
    expect(item).toMatchObject({
      subtotalAmount: 4500,
      discountTotal: 600,
      deliveryCharge: 70,
      totalAmount: 4470,
      itemCount: 2,
      totalQuantity: 3,
      createdAt: '2026-11-30T04:00:00.000Z',
    });
  });

  it('treats an unknown source as web and missing items as empty', () => {
    const item = toAdminOrderListItem({
      ...row,
      source: 'legacy',
      items: null,
      totalQuantity: null,
      itemDiscount: null,
    });
    expect(item.source).toBe('web');
    expect(item.items).toEqual([]);
    expect(item.totalQuantity).toBe(0);
    expect(item.discountTotal).toBe(100);
  });
});

describe('buildStatusCounts', () => {
  it('fills every status and totals them', () => {
    expect(
      buildStatusCounts([
        { status: 'pending', count: 3 },
        { status: 'delivered', count: 2 },
      ]),
    ).toEqual({
      all: 5,
      pending: 3,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 2,
      returned: 0,
      cancelled: 0,
    });
  });
});

describe('phoneSearchDigits', () => {
  it('turns +8801… and 8801… into the local 01… form', () => {
    expect(phoneSearchDigits('+8801712345678')).toBe('01712345678');
    expect(phoneSearchDigits('8801712')).toBe('01712');
    expect(phoneSearchDigits('017 1234')).toBe('0171234');
  });

  it('returns null when the search is not a phone fragment', () => {
    expect(phoneSearchDigits('Rahim')).toBeNull();
    expect(phoneSearchDigits('RL-2026')).toBeNull();
    expect(phoneSearchDigits('12')).toBeNull();
  });
});

describe('dhakaDayRange', () => {
  it('maps calendar days in Asia/Dhaka (UTC+6) to an inclusive UTC range', () => {
    expect(dhakaDayRange('2026-11-01', '2026-11-30')).toEqual({
      start: new Date('2026-10-31T18:00:00.000Z'),
      endExclusive: new Date('2026-11-30T18:00:00.000Z'),
    });
    expect(dhakaDayRange(undefined, undefined)).toEqual({ start: null, endExclusive: null });
  });
});

describe('OrdersRepository.listAdminOrders', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns a response that matches the shared schema', async () => {
    const results: unknown[] = [[row], [{ count: 1 }], [{ status: 'pending', count: 1 }]];
    let call = 0;
    const chain = (result: unknown) => {
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'leftJoin', 'where', 'orderBy', 'limit', 'offset', 'groupBy']) {
        c[m] = () => c;
      }
      c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return c;
    };
    jest.spyOn(db, 'select').mockImplementation((() => chain(results[call++])) as never);

    const response = await new OrdersRepository().listAdminOrders(
      AdminOrderListQuerySchema.parse({ q: 'rahim', status: 'pending', risk: 'high' }),
      DEFAULT_FRAUD_CHECK_SETTINGS,
    );

    expect(AdminOrderListResponseSchema.parse(response)).toEqual(response);
    expect(response.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(response.statusCounts.pending).toBe(1);
    expect(response.items[0]?.discountTotal).toBe(600);
    expect(response.items[0]?.fraudCheck).toBeNull();
  });

  /** PR-11: the filters are SQL, so render each query's WHERE and check it. */
  const listWheres = async (query: Record<string, unknown>, results: unknown[] = [[], [], []]) => {
    const wheres: unknown[] = [];
    let call = 0;
    const chain = (result: unknown) => {
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'leftJoin', 'orderBy', 'limit', 'offset', 'groupBy']) {
        c[m] = () => c;
      }
      c.where = (w: unknown) => {
        wheres.push(w);
        return c;
      };
      c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return c;
    };
    jest.spyOn(db, 'select').mockImplementation((() => chain(results[call++])) as never);
    const response = await new OrdersRepository().listAdminOrders(
      AdminOrderListQuerySchema.parse(query),
      DEFAULT_FRAUD_CHECK_SETTINGS,
    );
    const dialect = new PgDialect();
    return { response, queries: wheres.map((w) => dialect.sqlToQuery(w as SQL)) };
  };

  it('applies trash view, phone digits, Dhaka dates, zone and source to list, count and tabs', async () => {
    const zoneId = '123e4567-e89b-12d3-a456-426614174009';
    const { queries } = await listWheres({
      view: 'trash',
      q: '+8801712',
      from: '2026-12-01',
      to: '2026-12-02',
      zoneId,
      source: 'whatsapp',
      status: 'shipped',
    });

    const [list, count, tabs] = queries;
    expect(list!.sql).toContain('"orders"."deleted_at" is not null');
    expect(list!.params).toEqual(
      expect.arrayContaining([
        '%+8801712%',
        '%01712%',
        '2026-11-30T18:00:00.000Z',
        '2026-12-02T18:00:00.000Z',
        zoneId,
        'whatsapp',
        'shipped',
      ]),
    );
    expect(count).toEqual(list);
    // The status tabs count every status, so they skip only the status filter.
    expect(tabs!.params).not.toContain('shipped');
    expect(tabs!.params).toContain(zoneId);
  });

  it('shows only live orders by default and a total of 0 when nothing matches', async () => {
    const { response, queries } = await listWheres({}, [[], [], []]);
    expect(queries[0]!.sql).toContain('"orders"."deleted_at" is null');
    expect(queries[0]!.params).toEqual([]);
    expect(response.meta).toMatchObject({ total: 0 });
    expect(response.items).toEqual([]);
  });
});

const doneCheck: FraudCheckDbRow = {
  status: 'done',
  provider: 'smartpos',
  totalParcels: 20,
  delivered: 13,
  returned: 7,
  reports: 0,
  successRate: '65.00',
  checkedAt: new Date('2026-12-08T10:00:00.000Z'),
  lastError: null,
};

describe('toAdminFraudCheck', () => {
  it('returns null when the order has no check (left join miss) or an unknown status', () => {
    expect(toAdminFraudCheck(null, DEFAULT_FRAUD_CHECK_SETTINGS)).toBeNull();
    expect(
      toAdminFraudCheck({ ...doneCheck, status: 'weird' }, DEFAULT_FRAUD_CHECK_SETTINGS),
    ).toBeNull();
  });

  it('labels risk from the current settings, so new thresholds re-label old checks', () => {
    expect(toAdminFraudCheck(doneCheck, DEFAULT_FRAUD_CHECK_SETTINGS)).toEqual({
      status: 'done',
      risk: 'medium',
      provider: 'smartpos',
      totalParcels: 20,
      delivered: 13,
      returned: 7,
      successRate: 65,
      reports: 0,
      checkedAt: '2026-12-08T10:00:00.000Z',
      error: null,
    });
    const strict = { safeFrom: 90, highBelow: 70, minParcels: 3 };
    expect(toAdminFraudCheck(doneCheck, strict)?.risk).toBe('high');
  });

  it('shows the reason only for failed checks, with no risk until done', () => {
    const failed = { ...doneCheck, status: 'failed', lastError: 'Rate limited' };
    expect(toAdminFraudCheck(failed, DEFAULT_FRAUD_CHECK_SETTINGS)).toMatchObject({
      risk: null,
      error: 'Rate limited',
    });
    const pending = { ...doneCheck, status: 'pending', lastError: 'old' };
    expect(toAdminFraudCheck(pending, DEFAULT_FRAUD_CHECK_SETTINGS)).toMatchObject({
      risk: null,
      error: null,
    });
  });

  it('includes couriers only when the row carries them (detail)', () => {
    const couriers = [{ name: 'Pathao', total: 20, delivered: 13, returned: 7 }];
    expect(toAdminFraudCheck(doneCheck, DEFAULT_FRAUD_CHECK_SETTINGS)).not.toHaveProperty(
      'couriers',
    );
    expect(
      toAdminFraudCheck({ ...doneCheck, couriers }, DEFAULT_FRAUD_CHECK_SETTINGS)?.couriers,
    ).toEqual(couriers);
  });

  it('flows through the list item', () => {
    const item = toAdminOrderListItem({ ...row, fraudCheck: doneCheck });
    expect(item.fraudCheck?.risk).toBe('medium');
  });
});

describe('AdminOrderListQuerySchema risk', () => {
  it('accepts the risk labels and unchecked, rejects anything else', () => {
    expect(AdminOrderListQuerySchema.parse({ risk: 'unchecked' }).risk).toBe('unchecked');
    expect(AdminOrderListQuerySchema.safeParse({ risk: 'bogus' }).success).toBe(false);
  });
});

describe('OrdersService.listAdminOrders', () => {
  const settings = { safeFrom: 90, highBelow: 60, minParcels: 5 };
  const list = { items: [{ id: orderId }], meta: {}, statusCounts: {} };

  function setup(requeueStale: jest.Mock) {
    const repo = { listAdminOrders: jest.fn().mockResolvedValue(list) };
    const fraud = { getSettings: jest.fn().mockResolvedValue(settings), requeueStale };
    const service = new OrdersService(
      repo as unknown as OrdersRepository,
      {} as AntiFraudService,
      fraud as unknown as FraudCheckService,
    );
    return { service, repo };
  }

  it('reads the settings once and passes them to the query', async () => {
    const { service, repo } = setup(jest.fn().mockResolvedValue([]));
    const query = AdminOrderListQuerySchema.parse({ risk: 'high' });
    await expect(service.listAdminOrders(query)).resolves.toBe(list);
    expect(repo.listAdminOrders).toHaveBeenCalledWith(query, settings);
  });

  it('re-queues the page without waiting, and a failing re-queue does not fail the list', async () => {
    const never = jest.fn(() => new Promise<string[]>(() => undefined));
    await expect(
      setup(never).service.listAdminOrders(AdminOrderListQuerySchema.parse({})),
    ).resolves.toBe(list);
    expect(never).toHaveBeenCalledWith([orderId]);

    const failing = jest.fn().mockRejectedValue(new Error('db down'));
    await expect(
      setup(failing).service.listAdminOrders(AdminOrderListQuerySchema.parse({})),
    ).resolves.toBe(list);
  });

  it('does not re-queue Trash orders', async () => {
    const requeue = jest.fn().mockResolvedValue([]);
    await setup(requeue).service.listAdminOrders(
      AdminOrderListQuerySchema.parse({ view: 'trash' }),
    );
    expect(requeue).not.toHaveBeenCalled();
  });
});
