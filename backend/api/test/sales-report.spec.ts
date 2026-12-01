import { SalesReportQuerySchema } from '@ruvlora/shared';
import {
  buildSalesMetrics,
  buildSalesReport,
  dhakaDays,
  salesReportCsv,
} from '../src/modules/reports/reports.mappers';
import { ReportsService } from '../src/modules/reports/reports.service';
import { db } from '../src/database';

const row = (
  status: string,
  orders: number,
  amount: string,
  units: number,
  discount = '0.00',
  key: string | null = 'k',
  label: string | null = 'K',
) => ({ key, label, status, orders, amount, units, discount });

describe('SalesReportQuerySchema', () => {
  it('defaults to grouping by day', () => {
    expect(SalesReportQuerySchema.parse({ from: '2026-11-01', to: '2026-11-30' }).groupBy).toBe(
      'day',
    );
  });

  it('rejects a reversed or too long range', () => {
    expect(SalesReportQuerySchema.safeParse({ from: '2026-11-02', to: '2026-11-01' }).success).toBe(
      false,
    );
    expect(SalesReportQuerySchema.safeParse({ from: '2025-01-01', to: '2026-11-01' }).success).toBe(
      false,
    );
    expect(SalesReportQuerySchema.safeParse({ from: '2025-12-01', to: '2026-11-30' }).success).toBe(
      true,
    );
  });
});

describe('buildSalesMetrics', () => {
  it('counts only delivered as revenue, confirmed+shipped as booked, and the RTO rate', () => {
    const metrics = buildSalesMetrics([
      row('delivered', 3, '3000.00', 5, '150.00'),
      row('confirmed', 1, '800.00', 1, '0.00'),
      row('shipped', 2, '1700.50', 2, '20.00'),
      row('returned', 1, '900.00', 1, '0.00'),
      row('pending', 4, '4000.00', 4, '0.00'),
      row('cancelled', 2, '2000.00', 2, '0.00'),
    ]);

    expect(metrics).toEqual({
      deliveredOrders: 3,
      revenue: 3000,
      units: 5,
      averageOrderValue: 1000,
      discount: 150,
      bookedOrders: 3,
      bookedRevenue: 2500.5,
      returnedOrders: 1,
      rtoRate: 0.25,
    });
  });

  it('has no average or RTO rate when nothing was delivered or returned', () => {
    const metrics = buildSalesMetrics([row('pending', 1, '500.00', 1)]);
    expect(metrics.averageOrderValue).toBeNull();
    expect(metrics.rtoRate).toBeNull();
    expect(metrics.revenue).toBe(0);
  });

  it('rounds money to paisa', () => {
    const metrics = buildSalesMetrics([
      row('delivered', 3, '100.00', 3),
      row('delivered', 0, '0.10', 0, '0.20'),
    ]);
    expect(metrics.revenue).toBe(100.1);
    expect(metrics.averageOrderValue).toBe(33.37);
    expect(metrics.discount).toBe(0.2);
  });
});

describe('dhakaDays', () => {
  it('lists every calendar day in the range, inclusive', () => {
    expect(dhakaDays('2026-02-27', '2026-03-02')).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ]);
  });
});

describe('buildSalesReport', () => {
  const totals = [row('delivered', 2, '2000.00', 2, '0.00', null, null)];

  it('fills every day of the range, in date order', () => {
    const report = buildSalesReport(
      { from: '2026-11-01', to: '2026-11-03', groupBy: 'day' },
      totals,
      [
        row('delivered', 1, '1200.00', 1, '0.00', '2026-11-03', '2026-11-03'),
        row('delivered', 1, '800.00', 1, '0.00', '2026-11-01', '2026-11-01'),
      ],
    );

    expect(report.rows.map((r) => [r.key, r.revenue])).toEqual([
      ['2026-11-01', 800],
      ['2026-11-02', 0],
      ['2026-11-03', 1200],
    ]);
    expect(report.totals.revenue).toBe(2000);
    expect(report).toMatchObject({ from: '2026-11-01', to: '2026-11-03', groupBy: 'day' });
  });

  it('sorts other groups by revenue, then booked revenue, then name; labels missing groups', () => {
    const report = buildSalesReport(
      { from: '2026-11-01', to: '2026-11-30', groupBy: 'brand' },
      totals,
      [
        row('delivered', 1, '500.00', 1, '0.00', 'b1', 'Lattafa'),
        row('confirmed', 1, '900.00', 1, '0.00', 'b2', 'Armaf'),
        row('delivered', 1, '1500.00', 2, '0.00', null, null),
        row('confirmed', 1, '900.00', 1, '0.00', 'b3', 'Afnan'),
      ],
    );

    expect(report.rows.map((r) => [r.key, r.label])).toEqual([
      ['none', 'No brand'],
      ['b1', 'Lattafa'],
      ['b3', 'Afnan'],
      ['b2', 'Armaf'],
    ]);
  });
});

describe('salesReportCsv', () => {
  it('writes one line per row plus a totals line, escaping labels', () => {
    const report = buildSalesReport(
      { from: '2026-11-01', to: '2026-11-30', groupBy: 'product' },
      [row('delivered', 1, '1000.00', 2, '50.00')],
      [row('delivered', 1, '1000.00', 2, '50.00', 'p1', 'Oud "Royal", 100ml')],
    );

    const lines = salesReportCsv(report).split('\r\n');
    expect(lines[0]).toBe(
      'Product,Delivered orders,Revenue (BDT),Units,Average order value (BDT),Discount (BDT),Booked orders,Booked revenue (BDT),Returned orders,RTO rate (%)',
    );
    expect(lines[1]).toBe('"Oud ""Royal"", 100ml",1,1000.00,2,1000.00,50.00,0,0.00,0,0.0');
    expect(lines[2]).toBe('Total,1,1000.00,2,1000.00,50.00,0,0.00,0,0.0');
  });

  it('neutralises spreadsheet formulas in labels', () => {
    const report = buildSalesReport(
      { from: '2026-11-01', to: '2026-11-30', groupBy: 'product' },
      [],
      [row('delivered', 1, '10.00', 1, '0.00', 'p1', '=HYPERLINK("x")')],
    );
    expect(salesReportCsv(report).split('\r\n')[1].startsWith(`"'=HYPERLINK`)).toBe(true);
  });
});

describe('ReportsService.getSalesReport', () => {
  afterEach(() => jest.restoreAllMocks());

  it('combines the totals query with the grouped query', async () => {
    const results: unknown[] = [
      [row('delivered', 2, '2400.00', 3, '100.00', null, null)],
      [
        row('delivered', 1, '1400.00', 2, '100.00', 'z1', 'Inside Dhaka'),
        row('delivered', 1, '1000.00', 1, '0.00', 'z2', 'Outside Dhaka'),
      ],
    ];
    jest.spyOn(db, 'select').mockImplementation((() => {
      const result = results.shift();
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'where', 'leftJoin', 'innerJoin', 'groupBy']) c[m] = () => c;
      c.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
      return c;
    }) as never);

    const report = await new ReportsService().getSalesReport({
      from: '2026-11-01',
      to: '2026-11-30',
      groupBy: 'zone',
    });

    expect(report.totals).toMatchObject({ deliveredOrders: 2, revenue: 2400, discount: 100 });
    expect(report.rows.map((r) => r.label)).toEqual(['Inside Dhaka', 'Outside Dhaka']);
  });
});
