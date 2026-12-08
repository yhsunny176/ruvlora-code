import { AdminOrderListResponseSchema, AdminOrderListQuerySchema } from '@ruvlora/shared';
import {
  buildStatusCounts,
  dhakaDayRange,
  phoneSearchDigits,
  toAdminOrderListItem,
  type AdminOrderListRow,
} from '../src/modules/orders/orders-admin.mappers';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';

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
      AdminOrderListQuerySchema.parse({ q: 'rahim', status: 'pending' }),
    );

    expect(AdminOrderListResponseSchema.parse(response)).toEqual(response);
    expect(response.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(response.statusCounts.pending).toBe(1);
    expect(response.items[0]?.discountTotal).toBe(600);
  });
});
