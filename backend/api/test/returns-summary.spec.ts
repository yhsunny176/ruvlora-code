import { buildReturnsSummary } from '../src/modules/orders/orders-admin.mappers';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';

describe('buildReturnsSummary', () => {
  it('counts cancellations and returns, the return rate and restocked units', () => {
    const summary = buildReturnsSummary(
      [
        { status: 'cancelled', reason: 'Customer not reachable', unitsRestocked: 2 },
        { status: 'cancelled', reason: 'customer  not reachable ', unitsRestocked: '1' },
        { status: 'returned', reason: 'Refused at door', unitsRestocked: 3 },
        { status: 'cancelled', reason: null, unitsRestocked: 0 },
      ],
      3,
    );

    expect(summary).toEqual({
      cancelled: 3,
      returned: 1,
      delivered: 3,
      returnRate: 0.25,
      unitsRestocked: 6,
      topReasons: [
        { reason: 'Customer not reachable', count: 2 },
        { reason: 'No reason given', count: 1 },
        { reason: 'Refused at door', count: 1 },
      ],
    });
  });

  it('has no return rate when nothing was delivered or returned', () => {
    const summary = buildReturnsSummary([], 0);
    expect(summary).toEqual({
      cancelled: 0,
      returned: 0,
      delivered: 0,
      returnRate: null,
      unitsRestocked: 0,
      topReasons: [],
    });
  });

  it('keeps only the five most common reasons, ties alphabetical', () => {
    const rows = ['F', 'E', 'D', 'C', 'B', 'A', 'A'].map((reason) => ({
      status: 'cancelled',
      reason,
      unitsRestocked: 0,
    }));
    expect(buildReturnsSummary(rows, 0).topReasons.map((r) => r.reason)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
    ]);
  });

  it('ignores rows that are not cancelled or returned', () => {
    const summary = buildReturnsSummary(
      [{ status: 'delivered', reason: 'x', unitsRestocked: 5 }],
      1,
    );
    expect(summary.cancelled + summary.returned).toBe(0);
    expect(summary.unitsRestocked).toBe(0);
    expect(summary.topReasons).toEqual([]);
  });
});

describe('OrdersRepository.getReturnsSummary', () => {
  afterEach(() => jest.restoreAllMocks());

  it('combines the cancelled/returned rows with the delivered count', async () => {
    const results: unknown[] = [
      [
        { status: 'returned', reason: 'Damaged', unitsRestocked: 1 },
        { status: 'cancelled', reason: 'Changed mind', unitsRestocked: 2 },
      ],
      [{ count: 1 }],
    ];
    jest.spyOn(db, 'select').mockImplementation((() => {
      const result = results.shift();
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'where', 'leftJoin', 'groupBy']) c[m] = () => c;
      c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return c;
    }) as never);

    const summary = await new OrdersRepository().getReturnsSummary({
      from: '2026-11-01',
      to: '2026-11-30',
    });

    expect(summary.cancelled).toBe(1);
    expect(summary.returned).toBe(1);
    expect(summary.delivered).toBe(1);
    expect(summary.returnRate).toBe(0.5);
    expect(summary.unitsRestocked).toBe(3);
  });
});
