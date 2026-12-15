import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';
import {
  customers,
  deliveryZones,
  orderItems,
  orders,
  productVariants,
} from '../src/database/schema';
import type { CreateOrderDto } from '@ruvlora/shared';

// Customer numbers/addresses are covered by customers-edit.spec; here they are stubs.
jest.mock('../src/modules/customers/customer-contacts');

const variantId = '123e4567-e89b-12d3-a456-426614174001';
const zoneId = '123e4567-e89b-12d3-a456-426614174002';
const orderId = '123e4567-e89b-12d3-a456-426614174003';
const customerId = '123e4567-e89b-12d3-a456-426614174004';

/** Drizzle-like query chain: every builder method returns itself; awaiting it yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const method of ['innerJoin', 'leftJoin', 'where', 'limit', 'for', 'orderBy']) {
    c[method] = () => c;
  }
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

describe('OrdersRepository.createAtomicOrder snapshot', () => {
  const inserted: Array<{ table: unknown; values: Record<string, unknown> }> = [];

  beforeEach(() => {
    inserted.length = 0;
    const selectResults = new Map<unknown, unknown>([
      [
        productVariants,
        [
          {
            id: variantId,
            productId: 'p1',
            sku: 'RL-100-T',
            volumeMl: 100,
            variantType: 'tester_unit',
            price: '2500.00',
            discountType: 'percentage',
            discountValue: '10',
            stockQuantity: 5,
            isActive: true,
            productName: 'Rayhaan Lion',
          },
        ],
      ],
      [deliveryZones, [{ id: zoneId, name: 'Inside Dhaka', charge: '70.00', isActive: true }]],
      [customers, []],
    ]);

    const tx = {
      select: jest.fn(() => ({ from: (table: unknown) => chain(selectResults.get(table) ?? []) })),
      insert: jest.fn((table: unknown) => ({
        values: (values: Record<string, unknown>) => {
          inserted.push({ table, values });
          const returned =
            table === customers
              ? [{ id: customerId, email: null }]
              : table === orders
                ? [{ id: orderId, orderNumber: values.orderNumber, status: values.status }]
                : [];
          const result = chain(undefined) as Record<string, unknown>;
          result.returning = () => Promise.resolve(returned);
          return result;
        },
      })),
      update: jest.fn(() => ({ set: () => ({ where: () => Promise.resolve(undefined) }) })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(tx));
  });

  afterEach(() => jest.restoreAllMocks());

  const dto: CreateOrderDto = {
    customerName: 'Rahim Uddin',
    customerPhone: '01712345678',
    customerEmail: null,
    deliveryAddress: 'House 1, Road 2, Dhanmondi',
    deliveryDistrict: 'Dhaka',
    deliveryCity: 'Dhanmondi',
    deliveryZoneId: zoneId,
    couponCode: null,
    orderNotes: null,
    items: [{ variantId, quantity: 2 }],
    turnstileToken: 'token-123456',
  };

  it('stores the variant label and the pre-discount unit price on each item', async () => {
    await new OrdersRepository().createAtomicOrder(dto, '127.0.0.1');

    const item = inserted.find((i) => i.table === orderItems)?.values;
    expect(item).toMatchObject({
      variantLabel: '100 ml · Tester Unit',
      originalUnitPrice: '2500.00',
      unitPrice: '2250.00',
      quantity: 2,
      totalPrice: '4500.00',
    });
  });

  it('marks storefront orders with source web and no creating admin', async () => {
    await new OrdersRepository().createAtomicOrder(dto, '127.0.0.1');

    const order = inserted.find((i) => i.table === orders)?.values;
    expect(order).toMatchObject({ source: 'web', createdByAdminId: null, totalAmount: '4570.00' });
  });
});
