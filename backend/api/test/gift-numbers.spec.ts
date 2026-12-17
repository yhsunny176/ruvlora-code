import { type SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { db } from '../src/database';
import { soldQuantitySql } from '../src/modules/catalog/public-catalog';
import { DashboardService } from '../src/modules/dashboard/dashboard.service';
import {
  buildPurchaseEvent,
  type PurchaseOrder,
} from '../src/modules/orders/meta-purchase.service';
import { ReportsService } from '../src/modules/reports/reports.service';
import {
  salesOrdersTotalsSql,
  toSalesOrderRow,
  type SalesOrderRawRow,
} from '../src/modules/reports/sales-orders.query';
import { sql } from 'drizzle-orm';

// Gift lines (admin "free gift"): price 0, worth in original_unit_price. They must never read as
// a discount, a sale or a purchased item.
const render = (fragment: SQL) => new PgDialect().sqlToQuery(fragment).sql;

describe('gift lines stay out of the numbers', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sales orders report: a gift is not a markdown', () => {
    const raw = {
      id: 'o1',
      orderNumber: 'RL-1',
      createdAt: '2026-12-05T04:00:00.000Z',
      customerName: 'Rahim',
      customerPhone: '01712345678',
      zoneName: null,
      couponCode: null,
      subtotal: '2800.00',
      orderDiscount: '0.00',
      deliveryCharge: '80.00',
      total: '2880.00',
      status: 'delivered',
      source: 'phone',
      items: [
        {
          productName: 'Oud',
          variantLabel: '100 ml',
          volumeMl: 100,
          sku: 'OUD-100',
          quantity: '1',
          unitPrice: '2800.00',
          originalUnitPrice: '3000.00',
          lineTotal: '2800.00',
          isGift: false,
        },
        {
          productName: 'Hawas',
          variantLabel: '5 ml',
          volumeMl: 5,
          sku: 'HW-5',
          quantity: '1',
          unitPrice: '0.00',
          originalUnitPrice: '350.00',
          lineTotal: '0.00',
          isGift: true,
        },
      ],
    } as unknown as SalesOrderRawRow;
    expect(toSalesOrderRow(raw)).toMatchObject({ markdownDiscount: 200, units: 2 });
    expect(render(salesOrdersTotalsSql(sql`true`, ['delivered']))).toMatch(/not (oi\.)?is_gift/);
  });

  it('sales report: discount sums skip gift lines (order and item groupings)', async () => {
    const fields: Array<Record<string, SQL>> = [];
    jest.spyOn(db, 'select').mockImplementation(((f: Record<string, SQL>) => {
      fields.push(f);
      const c: Record<string, unknown> = {};
      for (const m of ['from', 'where', 'leftJoin', 'innerJoin', 'groupBy']) c[m] = () => c;
      c.then = (resolve: (v: unknown) => unknown) => Promise.resolve([]).then(resolve);
      return c;
    }) as never);
    const service = new ReportsService();
    await service.getSalesReport({ from: '2026-11-01', to: '2026-11-30', groupBy: 'zone' });
    await service.getSalesReport({ from: '2026-11-01', to: '2026-11-30', groupBy: 'product' });
    const discounts = fields.map((f) => render(f.discount!));
    expect(discounts.length).toBeGreaterThanOrEqual(3);
    for (const d of discounts) expect(d).toMatch(/is_gift/);
  });

  it('best sellers and dashboard top sellers skip gift lines', async () => {
    expect(render(soldQuantitySql)).toMatch(/not "order_items"\."is_gift"/);
    const execute = jest.spyOn(db, 'execute').mockResolvedValue({ rows: [] } as never);
    await new DashboardService().getSummary('7d', true).catch(() => undefined);
    const statement = render(execute.mock.calls[0]![0] as SQL);
    expect(statement).toMatch(/not (oi\.)?is_gift/);
  });

  it('Meta Purchase contents leave gifts out; value stays the order total', () => {
    const order: PurchaseOrder = {
      orderNumber: 'RL-1',
      customerId: null,
      customerName: 'Rahim Uddin',
      customerPhone: '01712345678',
      customerEmail: null,
      deliveryCity: 'Dhanmondi',
      totalAmount: '2880.00',
      items: [
        { variantId: 'v1', quantity: 1, unitPrice: '2800.00', isGift: false },
        { variantId: 'v2', quantity: 1, unitPrice: '0.00', isGift: true },
      ],
    };
    const e = buildPurchaseEvent(order, {}, 1_700_000_000, 'http://localhost:3000');
    expect(e.custom_data).toMatchObject({
      value: 2880,
      content_ids: ['v1'],
      num_items: 1,
    });
  });
});
