import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { db } from '../src/database';
import {
  customers,
  deliveryZones,
  inventoryLogs,
  orderItems,
  orders,
  productVariants,
} from '../src/database/schema';
import { DEFAULT_FRAUD_CHECK_SETTINGS, type CreateOrderDto } from '@ruvlora/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';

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
  const updatedTables: unknown[] = [];
  let selectResults: Map<unknown, unknown>;

  beforeEach(() => {
    inserted.length = 0;
    updatedTables.length = 0;
    selectResults = new Map<unknown, unknown>([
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
      update: jest.fn((table: unknown) => {
        updatedTables.push(table);
        return { set: () => ({ where: () => Promise.resolve(undefined) }) };
      }),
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

  const expectNothingWritten = () => {
    expect(inserted).toEqual([]);
    expect(updatedTables).toEqual([]);
  };

  it('refuses a variant that is inactive or gone (the locked read returns fewer rows)', async () => {
    selectResults.set(productVariants, []);

    await expect(new OrdersRepository().createAtomicOrder(dto, '127.0.0.1')).rejects.toThrow(
      new NotFoundException('One or more selected fragrance variants are no longer available'),
    );
    expectNothingWritten();
  });

  it('sums repeated lines of one variant against its stock and names what is left', async () => {
    const twoLines = {
      ...dto,
      items: [
        { variantId, quantity: 3 },
        { variantId, quantity: 3 },
      ],
    };

    await expect(new OrdersRepository().createAtomicOrder(twoLines, '127.0.0.1')).rejects.toThrow(
      new ConflictException('Insufficient stock for "Rayhaan Lion" (100ml). Only 5 remaining.'),
    );
    expectNothingWritten();
  });

  it('refuses an inactive or unknown delivery zone before writing anything', async () => {
    selectResults.set(deliveryZones, []);

    await expect(new OrdersRepository().createAtomicOrder(dto, '127.0.0.1')).rejects.toThrow(
      new NotFoundException('Selected delivery zone is invalid or inactive'),
    );
    expectNothingWritten();
  });

  it('decrements stock by the ordered quantity and logs it against the order', async () => {
    await new OrdersRepository().createAtomicOrder(dto, '127.0.0.1');

    expect(updatedTables).toContain(productVariants);
    expect(inserted.map((i) => i.table)).toEqual(
      expect.arrayContaining([orders, orderItems, inventoryLogs]),
    );
    expect(inserted.find((i) => i.table === inventoryLogs)?.values).toMatchObject({
      variantId,
      quantityChange: -2,
      previousStock: 5,
      newStock: 3,
      referenceId: orderId,
    });
  });
});

describe('OrdersRepository admin reads', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns 404 for an order detail that does not exist', async () => {
    jest.spyOn(db, 'select').mockImplementation((() => ({ from: () => chain([]) })) as never);
    await expect(
      new OrdersRepository().getAdminOrderDetail(orderId, DEFAULT_FRAUD_CHECK_SETTINGS),
    ).rejects.toThrow(NotFoundException);
  });

  it('reports a phone with no customer as not found, in the 01… form, without more queries', async () => {
    const select = jest.spyOn(db, 'select');
    expect(await new OrdersRepository().lookupCustomer('+8801712345678')).toEqual({
      found: false,
      phone: '01712345678',
      customer: null,
      orders: { total: 0, delivered: 0, returned: 0, cancelled: 0 },
    });
    expect(select).not.toHaveBeenCalled();
  });

  it('skips the variant query for a search under 2 characters or no ids', async () => {
    const select = jest.spyOn(db, 'select');
    const repo = new OrdersRepository();
    expect(await repo.searchVariantsForOrder('  a ')).toEqual({ items: [] });
    expect(await repo.variantsForOrderByIds([])).toEqual({ items: [] });
    expect(select).not.toHaveBeenCalled();
  });
});
