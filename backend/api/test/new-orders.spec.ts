import { AdminNewOrdersSchema } from '@ruvlora/shared';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';

function mockSelect(result: unknown): jest.SpyInstance {
  return jest.spyOn(db, 'select').mockImplementation((() => {
    const c: Record<string, unknown> = {};
    for (const m of ['from', 'where']) c[m] = () => c;
    c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return c;
  }) as never);
}

describe('OrdersRepository.countNewOrders', () => {
  const now = new Date('2026-12-01T10:06:00.000Z');

  afterEach(() => jest.restoreAllMocks());

  it('only sets a baseline when there is no since (no query)', async () => {
    const select = mockSelect([]);
    const result = await new OrdersRepository().countNewOrders(undefined, now);

    expect(select).not.toHaveBeenCalled();
    expect(result).toEqual({ count: 0, latestAt: null, serverTime: now.toISOString() });
    expect(AdminNewOrdersSchema.safeParse(result).success).toBe(true);
  });

  it('returns the count and the newest order time as ISO', async () => {
    mockSelect([{ count: 2, latestAt: '2026-12-01 10:05:00.123+00' }]);
    const result = await new OrdersRepository().countNewOrders(
      new Date('2026-12-01T10:00:00.000Z'),
      now,
    );

    expect(result).toEqual({
      count: 2,
      latestAt: '2026-12-01T10:05:00.123Z',
      serverTime: now.toISOString(),
    });
    expect(AdminNewOrdersSchema.safeParse(result).success).toBe(true);
  });

  it('accepts a Date from the driver and a string count', async () => {
    mockSelect([{ count: '1', latestAt: new Date('2026-12-01T10:01:00.000Z') }]);
    const result = await new OrdersRepository().countNewOrders(
      new Date('2026-12-01T10:00:00.000Z'),
      now,
    );
    expect(result.count).toBe(1);
    expect(result.latestAt).toBe('2026-12-01T10:01:00.000Z');
  });

  it('reports nothing new when no rows match', async () => {
    mockSelect([{ count: 0, latestAt: null }]);
    const result = await new OrdersRepository().countNewOrders(
      new Date('2026-12-01T10:00:00.000Z'),
      now,
    );
    expect(result).toEqual({ count: 0, latestAt: null, serverTime: now.toISOString() });
  });
});
