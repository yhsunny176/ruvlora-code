import { BadRequestException, ConflictException } from '@nestjs/common';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';
import { coupons, customers, deliveryZones, orders, productVariants } from '../src/database/schema';
import type { CreateOrderDto } from '@ruvlora/shared';
import { findCustomerIdByPhone } from '../src/modules/customers/customer-contacts';

// Customer numbers/addresses are covered by customers-edit.spec; here they are stubs.
jest.mock('../src/modules/customers/customer-contacts');

const variantId = '123e4567-e89b-12d3-a456-426614174001';
const zoneId = '123e4567-e89b-12d3-a456-426614174002';
const orderId = '123e4567-e89b-12d3-a456-426614174003';
const couponId = '123e4567-e89b-12d3-a456-426614174005';

type CouponRow = Record<string, unknown>;

const couponRow = (overrides: CouponRow = {}): CouponRow => ({
  id: couponId,
  code: 'EID10',
  discountType: 'percentage',
  discountValue: '10.00',
  minOrderAmount: '0.00',
  maxDiscountAmount: null,
  usageLimit: null,
  usageCount: 0,
  validFrom: null,
  validUntil: null,
  isActive: true,
  ...overrides,
});

describe('checkout coupon rules (server-side)', () => {
  const inserted: Array<{ table: unknown; values: Record<string, unknown> }> = [];
  const lockedTables: unknown[] = [];
  let coupon: CouponRow | undefined;
  let couponIncrementReturns: unknown[];
  let couponUpdates: number;
  let earlierCouponOrders: unknown[];

  function chain(result: unknown, table?: unknown) {
    const c: Record<string, unknown> = {};
    for (const method of ['innerJoin', 'leftJoin', 'where', 'limit', 'orderBy']) {
      c[method] = () => c;
    }
    c.for = () => {
      lockedTables.push(table);
      return c;
    };
    c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject);
    return c;
  }

  beforeEach(() => {
    inserted.length = 0;
    lockedTables.length = 0;
    coupon = couponRow();
    couponIncrementReturns = [{ id: couponId }];
    couponUpdates = 0;
    earlierCouponOrders = [];

    const selectResult = (table: unknown): unknown => {
      if (table === productVariants) {
        return [
          {
            id: variantId,
            productId: 'p1',
            sku: 'RL-100',
            volumeMl: 100,
            variantType: 'full_bottle',
            price: '2500.00',
            discountType: null,
            discountValue: null,
            stockQuantity: 5,
            isActive: true,
            productName: 'Rayhaan Lion',
          },
        ];
      }
      if (table === deliveryZones) {
        return [{ id: zoneId, name: 'Inside Dhaka', charge: '70.00', isActive: true }];
      }
      if (table === coupons) return coupon ? [coupon] : [];
      if (table === orders) return earlierCouponOrders;
      return [];
    };

    const tx = {
      select: jest.fn(() => ({ from: (table: unknown) => chain(selectResult(table), table) })),
      insert: jest.fn((table: unknown) => ({
        values: (values: Record<string, unknown>) => {
          inserted.push({ table, values });
          const returned =
            table === customers
              ? [{ id: 'c1', email: null }]
              : table === orders
                ? [{ id: orderId, orderNumber: values.orderNumber, status: values.status }]
                : [];
          const result = chain(undefined) as Record<string, unknown>;
          result.returning = () => Promise.resolve(returned);
          return result;
        },
      })),
      update: jest.fn((table: unknown) => ({
        set: () => ({
          where: () => {
            if (table === coupons) couponUpdates += 1;
            const result = chain(undefined) as Record<string, unknown>;
            result.returning = () =>
              Promise.resolve(table === coupons ? couponIncrementReturns : []);
            return result;
          },
        }),
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(tx));
  });

  afterEach(() => jest.restoreAllMocks());

  const dto = (couponCode: string | null): CreateOrderDto => ({
    customerName: 'Rahim Uddin',
    customerPhone: '01712345678',
    customerEmail: null,
    deliveryAddress: 'House 1, Road 2, Dhanmondi',
    deliveryDistrict: 'Dhaka',
    deliveryCity: 'Dhanmondi',
    deliveryZoneId: zoneId,
    couponCode,
    orderNotes: null,
    items: [{ variantId, quantity: 2 }],
    turnstileToken: 'token-123456',
  });

  const placedOrder = () => inserted.find((i) => i.table === orders)?.values;

  it('applies a valid coupon, locks its row and increments usage once', async () => {
    await new OrdersRepository().createAtomicOrder(dto('EID10'), '127.0.0.1');

    expect(lockedTables).toContain(coupons);
    expect(couponUpdates).toBe(1);
    expect(placedOrder()).toMatchObject({
      couponId,
      subtotalAmount: '5000.00',
      discountAmount: '500.00',
      totalAmount: '4570.00',
    });
  });

  it('caps a fixed coupon at the subtotal', async () => {
    coupon = couponRow({ discountType: 'fixed_amount', discountValue: '9000.00' });
    await new OrdersRepository().createAtomicOrder(dto('EID10'), '127.0.0.1');

    expect(placedOrder()).toMatchObject({ discountAmount: '5000.00', totalAmount: '70.00' });
  });

  it.each([
    ['unknown code', undefined, /not found/i],
    ['inactive', couponRow({ isActive: false }), /not active/i],
    ['expired', couponRow({ validUntil: new Date('2020-01-01T00:00:00Z') }), /expired/i],
    ['not started', couponRow({ validFrom: new Date('2999-01-01T00:00:00Z') }), /not valid yet/i],
    ['limit reached', couponRow({ usageLimit: 3, usageCount: 3 }), /usage limit/i],
    ['below minimum', couponRow({ minOrderAmount: '6000.00' }), /at least ৳6,000/],
  ])('rejects a %s coupon and places no order', async (_label, row, message) => {
    coupon = row;
    const attempt = new OrdersRepository().createAtomicOrder(dto('EID10'), '127.0.0.1');

    await expect(attempt).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      new OrdersRepository().createAtomicOrder(dto('EID10'), '127.0.0.1'),
    ).rejects.toThrow(message);
    expect(placedOrder()).toBeUndefined();
    expect(couponUpdates).toBe(0);
  });

  it('refuses when the guarded increment finds the limit already used', async () => {
    coupon = couponRow({ usageLimit: 1, usageCount: 0 });
    couponIncrementReturns = [];

    await expect(
      new OrdersRepository().createAtomicOrder(dto('EID10'), '127.0.0.1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(placedOrder()).toBeUndefined();
  });

  it('refuses a coupon this phone number already used, and places no order', async () => {
    jest.mocked(findCustomerIdByPhone).mockResolvedValue('c1');
    earlierCouponOrders = [{ id: 'earlier-order' }];

    await expect(
      new OrdersRepository().createAtomicOrder(dto('EID10'), '127.0.0.1'),
    ).rejects.toThrow('You have already used this coupon');
    expect(placedOrder()).toBeUndefined();
    expect(couponUpdates).toBe(0);
  });

  it('accepts the coupon for a known customer who has not used it yet', async () => {
    jest.mocked(findCustomerIdByPhone).mockResolvedValue('c1');

    await new OrdersRepository().createAtomicOrder(dto('EID10'), '127.0.0.1');

    expect(couponUpdates).toBe(1);
    expect(placedOrder()).toMatchObject({ couponId });
  });

  it('ignores coupons entirely when none is given', async () => {
    await new OrdersRepository().createAtomicOrder(dto(null), '127.0.0.1');

    expect(couponUpdates).toBe(0);
    expect(placedOrder()).toMatchObject({ couponId: null, discountAmount: '0.00' });
  });
});
