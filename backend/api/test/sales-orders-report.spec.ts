import 'reflect-metadata';
import { SalesOrdersReportSchema, SalesOrdersQuerySchema } from '@ruvlora/shared';
import { db } from '../src/database';
import { ReportsController } from '../src/modules/reports/reports.controller';
import { ReportsService } from '../src/modules/reports/reports.service';
import {
  buildSalesOrdersReport,
  toSalesOrderRow,
  type SalesOrderRawRow,
} from '../src/modules/reports/sales-orders.query';
import { ROLES_KEY } from '../src/modules/auth/roles.decorator';

const rawRow = (overrides: Partial<SalesOrderRawRow> = {}): SalesOrderRawRow => ({
  id: 'o1',
  orderNumber: 'RL-20261205-AB12',
  createdAt: '2026-12-05 04:00:00+00',
  customerName: 'Rahim Uddin',
  customerPhone: '01712345678',
  district: 'Dhaka',
  zoneName: 'Inside Dhaka',
  couponCode: 'WINTER10',
  subtotal: '6300.00',
  orderDiscount: '630.00',
  deliveryCharge: '80.00',
  total: '5750.00',
  status: 'confirmed',
  source: 'web',
  items: [
    {
      productName: 'Rayhaan Lion',
      variantLabel: '100 ml',
      volumeMl: 100,
      sku: 'RAY-LION-100',
      quantity: 2,
      unitPrice: 2800,
      originalUnitPrice: 3000,
      lineTotal: 5600,
    },
    {
      productName: 'Oud Mini',
      variantLabel: null,
      volumeMl: 10,
      sku: 'OUD-10',
      quantity: 1,
      unitPrice: 700,
      originalUnitPrice: null,
      lineTotal: 700,
    },
  ],
  ...overrides,
});

const query = SalesOrdersQuerySchema.parse({ from: '2026-12-01', to: '2026-12-05' });

describe('toSalesOrderRow', () => {
  it('turns numeric strings into numbers and sums units and markdowns', () => {
    const row = toSalesOrderRow(rawRow());
    expect(row).toMatchObject({
      createdAt: '2026-12-05T04:00:00.000Z',
      units: 3,
      subtotal: 6300,
      orderDiscount: 630,
      markdownDiscount: 400, // (3000 - 2800) x 2; unknown original price counts as none
      deliveryCharge: 80,
      total: 5750,
      couponCode: 'WINTER10',
    });
    expect(row.items[1]).toMatchObject({ variantLabel: null, originalUnitPrice: null });
  });

  it('copes with an order that has no item rows', () => {
    const row = toSalesOrderRow(rawRow({ items: null }));
    expect(row.items).toEqual([]);
    expect(row.units).toBe(0);
    expect(row.markdownDiscount).toBe(0);
  });
});

describe('buildSalesOrdersReport', () => {
  it('fills status counts, totals and paging', () => {
    const report = buildSalesOrdersReport(
      { ...query, page: 2, limit: 1 },
      ['confirmed', 'delivered'],
      [rawRow()],
      {
        orders: '3',
        units: 7,
        subtotal: '15000.00',
        orderDiscount: '630.00',
        markdownDiscount: '400.00',
        deliveryCharge: '240.00',
        total: '14610.00',
        statusCounts: { confirmed: 2, delivered: 1, cancelled: 4 },
        statusAmounts: { confirmed: '9000.00', delivered: '5610.00', cancelled: '12000.50' },
      },
    );
    expect(report.totals).toEqual({
      orders: 3,
      units: 7,
      subtotal: 15000,
      orderDiscount: 630,
      markdownDiscount: 400,
      deliveryCharge: 240,
      total: 14610,
    });
    expect(report.statusCounts).toEqual({
      pending: 0,
      confirmed: 2,
      processing: 0,
      shipped: 0,
      delivered: 1,
      returned: 0,
      cancelled: 4,
    });
    expect(report.statusAmounts).toEqual({
      pending: 0,
      confirmed: 9000,
      processing: 0,
      shipped: 0,
      delivered: 5610,
      returned: 0,
      cancelled: 12000.5,
    });
    expect(report.meta).toEqual({ page: 2, limit: 1, total: 3, totalPages: 3 });
    expect(report.statuses).toEqual(['confirmed', 'delivered']);
    expect(SalesOrdersReportSchema.safeParse(report).success).toBe(true);
  });

  it('handles an empty period', () => {
    const report = buildSalesOrdersReport(query, ['pending'], [], undefined);
    expect(report.totals.orders).toBe(0);
    expect(report.meta.totalPages).toBe(0);
    expect(SalesOrdersReportSchema.safeParse(report).success).toBe(true);
  });
});

describe('ReportsService.getSalesOrders', () => {
  afterEach(() => jest.restoreAllMocks());

  it('uses two statements and the default sales statuses', async () => {
    const execute = jest
      .spyOn(db, 'execute')
      .mockResolvedValueOnce({ rows: [rawRow()] } as never)
      .mockResolvedValueOnce({
        rows: [
          {
            orders: 1,
            units: 3,
            subtotal: '6300.00',
            orderDiscount: '630.00',
            markdownDiscount: '400.00',
            deliveryCharge: '80.00',
            total: '5750.00',
            statusCounts: { confirmed: 1 },
          },
        ],
      } as never);

    const report = await new ReportsService().getSalesOrders(query);

    expect(execute).toHaveBeenCalledTimes(2);
    expect(report.statuses).toEqual([
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'returned',
    ]);
    expect(report.items).toHaveLength(1);
    expect(report.totals.total).toBe(5750);
  });
});

describe('ReportsController', () => {
  it('opens the sales orders report to every admin role', () => {
    expect(Reflect.getMetadata(ROLES_KEY, ReportsController)).toEqual([
      'owner',
      'manager',
      'staff',
    ]);
    expect(typeof ReportsController.prototype.salesOrders).toBe('function');
  });
});
