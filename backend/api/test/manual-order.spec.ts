import { ConflictException, ForbiddenException } from '@nestjs/common';
import { AdminManualOrderSchema, type AdminManualOrder } from '@ruvlora/shared';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { OrdersService } from '../src/modules/orders/orders.service';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { db } from '../src/database';
import {
  customers,
  deliveryZones,
  inventoryLogs,
  orderItems,
  orderStatusHistory,
  orders,
  productVariants,
} from '../src/database/schema';

// Customer numbers/addresses are covered by customers-edit.spec; here they are stubs.
jest.mock('../src/modules/customers/customer-contacts');

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;
const adminId = id(90);

/** Drizzle-like chain: builder methods return itself; awaiting yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['innerJoin', 'leftJoin', 'where', 'limit', 'for', 'orderBy', 'groupBy']) {
    c[m] = () => c;
  }
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

const input = (overrides: Record<string, unknown> = {}): AdminManualOrder =>
  AdminManualOrderSchema.parse({
    customerName: 'Rahim Uddin',
    customerPhone: '01712345678',
    deliveryAddress: 'House 1, Road 2',
    deliveryDistrict: 'Chattogram',
    deliveryCity: 'Agrabad',
    deliveryZoneId: id(2),
    items: [{ variantId: id(1), quantity: 2 }],
    source: 'phone',
    ...overrides,
  });

describe('OrdersRepository.createManualOrder', () => {
  const inserted: Array<{ table: unknown; values: Record<string, unknown> }> = [];
  const updated: Array<{ table: unknown; values: Record<string, unknown> }> = [];
  let stock = 5;

  beforeEach(() => {
    inserted.length = 0;
    updated.length = 0;
    stock = 5;
    const tx = {
      select: jest.fn(() => ({
        from: (table: unknown) => {
          if (table === productVariants) {
            return chain([
              {
                id: id(1),
                productId: id(3),
                sku: 'RL-100',
                volumeMl: 100,
                variantType: 'full_presentation',
                price: '2500.00',
                discountType: 'percentage',
                discountValue: '10',
                stockQuantity: stock,
                isActive: true,
                productName: 'Rayhaan Lion',
              },
            ]);
          }
          if (table === deliveryZones) {
            return chain([{ id: id(2), name: 'Outside Dhaka', charge: '130.00', isActive: true }]);
          }
          return chain([]); // customers: new customer
        },
      })),
      insert: jest.fn((table: unknown) => ({
        values: (values: Record<string, unknown>) => {
          inserted.push({ table, values });
          const returned =
            table === customers
              ? [{ id: id(4), email: null }]
              : table === orders
                ? [{ id: id(5), orderNumber: values.orderNumber, status: values.status }]
                : [];
          const result = chain(undefined) as Record<string, unknown>;
          result.returning = () => Promise.resolve(returned);
          return result;
        },
      })),
      update: jest.fn((table: unknown) => ({
        set: (values: Record<string, unknown>) => {
          updated.push({ table, values });
          return { where: () => Promise.resolve(undefined) };
        },
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(tx));
  });

  afterEach(() => jest.restoreAllMocks());

  const valuesFor = (table: unknown) => inserted.find((i) => i.table === table)?.values;

  it('places a confirmed phone order with the admin, server prices and a history row', async () => {
    const result = await new OrdersRepository().createManualOrder(input(), {
      adminId,
      historyNote: 'Created manually (Phone order)',
    });

    expect(valuesFor(orders)).toMatchObject({
      source: 'phone',
      createdByAdminId: adminId,
      status: 'confirmed',
      subtotalAmount: '4500.00', // 2 × 2250 (10% product discount)
      discountAmount: '0.00',
      deliveryCharge: '130.00',
      totalAmount: '4630.00',
      turnstileVerified: false,
      ipAddress: null,
    });
    expect(valuesFor(orderItems)).toMatchObject({
      unitPrice: '2250.00',
      originalUnitPrice: '2500.00',
    });
    expect(valuesFor(orderStatusHistory)).toMatchObject({
      fromStatus: 'pending',
      toStatus: 'confirmed',
      changedByAdminId: adminId,
      note: 'Created manually (Phone order)',
    });
    expect(valuesFor(inventoryLogs)).toMatchObject({
      quantityChange: -2,
      previousStock: 5,
      newStock: 3,
    });
    expect(updated.find((u) => u.table === productVariants)?.values.stockQuantity).toBe(3);
    expect(result).toMatchObject({ status: 'confirmed', totalAmount: 4630 });
  });

  it('applies a fixed discount and a delivery override', async () => {
    await new OrdersRepository().createManualOrder(
      input({ discount: { type: 'fixed_amount', value: 500 }, deliveryChargeOverride: 0 }),
      { adminId, historyNote: 'x' },
    );
    expect(valuesFor(orders)).toMatchObject({
      discountAmount: '500.00',
      deliveryCharge: '0.00',
      totalAmount: '4000.00',
    });
  });

  it('caps a fixed discount at the subtotal and supports percentages and pending', async () => {
    await new OrdersRepository().createManualOrder(
      input({ discount: { type: 'fixed_amount', value: 99999 } }),
      { adminId, historyNote: 'x' },
    );
    expect(valuesFor(orders)).toMatchObject({ discountAmount: '4500.00', totalAmount: '130.00' });

    inserted.length = 0;
    await new OrdersRepository().createManualOrder(
      input({ discount: { type: 'percentage', value: 10 }, initialStatus: 'pending' }),
      { adminId, historyNote: 'x' },
    );
    expect(valuesFor(orders)).toMatchObject({
      status: 'pending',
      discountAmount: '450.00',
      totalAmount: '4180.00',
    });
  });

  it('backdates the order (created time and order number) to a custom order date', async () => {
    const orderDate = new Date(Date.now() - 3 * 86_400_000);
    orderDate.setUTCHours(9, 30, 0, 0);
    await new OrdersRepository().createManualOrder(input({ orderDate: orderDate.toISOString() }), {
      adminId,
      historyNote: 'x',
    });
    const values = valuesFor(orders)!;
    expect(values.createdAt).toEqual(orderDate);
    const ymd = orderDate.toISOString().slice(0, 10).replace(/-/g, '');
    expect(values.orderNumber).toMatch(new RegExp(`^RL-${ymd}-`));
  });

  it('leaves the created time to the database when no order date is given', async () => {
    await new OrdersRepository().createManualOrder(input(), { adminId, historyNote: 'x' });
    expect(valuesFor(orders)!.createdAt).toBeUndefined();
  });

  it('refuses to oversell with 409', async () => {
    stock = 1;
    await expect(
      new OrdersRepository().createManualOrder(input(), { adminId, historyNote: 'x' }),
    ).rejects.toThrow(ConflictException);
    expect(valuesFor(orders)).toBeUndefined();
  });

  const itemsFor = (table: unknown) =>
    inserted.filter((i) => i.table === table).map((i) => i.values);

  it('stores a gift line at 0 with its worth, keeps it out of the totals and takes its stock', async () => {
    await new OrdersRepository().createManualOrder(
      input({
        items: [
          { variantId: id(1), quantity: 2 },
          { variantId: id(1), quantity: 1, isGift: true },
        ],
        discount: { type: 'percentage', value: 10 },
      }),
      { adminId, historyNote: 'Created manually (Phone order)' },
    );

    expect(valuesFor(orders)).toMatchObject({
      subtotalAmount: '4500.00',
      discountAmount: '450.00',
      totalAmount: '4180.00',
    });
    const [paid, gift] = itemsFor(orderItems);
    expect(paid).toMatchObject({ isGift: false, unitPrice: '2250.00', totalPrice: '4500.00' });
    expect(gift).toMatchObject({
      isGift: true,
      unitPrice: '0.00',
      originalUnitPrice: '2500.00',
      quantity: 1,
      totalPrice: '0.00',
    });
    expect(itemsFor(inventoryLogs)).toEqual([
      expect.objectContaining({ quantityChange: -2, previousStock: 5, newStock: 3 }),
      expect.objectContaining({ quantityChange: -1, previousStock: 3, newStock: 2 }),
    ]);
    expect(
      updated.filter((u) => u.table === productVariants).map((u) => u.values.stockQuantity),
    ).toEqual([3, 2]);
    expect(valuesFor(orderStatusHistory)?.note).toBe(
      'Created manually (Phone order). Includes gift: 1 × Rayhaan Lion (100 ml)',
    );
  });

  it('checks stock on the paid and gift lines together (409, nothing written)', async () => {
    stock = 2;
    await expect(
      new OrdersRepository().createManualOrder(
        input({
          items: [
            { variantId: id(1), quantity: 2 },
            { variantId: id(1), quantity: 1, isGift: true },
          ],
        }),
        { adminId, historyNote: 'x' },
      ),
    ).rejects.toThrow(ConflictException);
    expect(inserted).toEqual([]);
    expect(updated).toEqual([]);
  });

  it('charges a gift its special price (in the subtotal) and refuses one above the product price', async () => {
    await new OrdersRepository().createManualOrder(
      input({ items: [{ variantId: id(1), quantity: 2, isGift: true, giftPrice: 1000 }] }),
      { adminId, historyNote: 'Created manually (Phone order)' },
    );
    expect(itemsFor(orderItems)[0]).toMatchObject({
      isGift: true,
      unitPrice: '1000.00',
      originalUnitPrice: '2500.00',
      totalPrice: '2000.00',
    });
    expect(valuesFor(orders)).toMatchObject({ subtotalAmount: '2000.00' });
    expect(valuesFor(orderStatusHistory)?.note).toBe(
      'Created manually (Phone order). Includes gift: 2 × Rayhaan Lion (100 ml) at 1000.00 BDT each',
    );

    inserted.length = 0;
    await expect(
      new OrdersRepository().createManualOrder(
        input({ items: [{ variantId: id(1), quantity: 1, isGift: true, giftPrice: 2600 }] }),
        { adminId, historyNote: 'x' },
      ),
    ).rejects.toThrow(/more than its price/);
    expect(valuesFor(orders)).toBeUndefined();
  });

  it('places a gift-only order: delivery charge only, a discount has nothing to take', async () => {
    await new OrdersRepository().createManualOrder(
      input({
        items: [{ variantId: id(1), quantity: 1, isGift: true }],
        discount: { type: 'fixed_amount', value: 500 },
      }),
      { adminId, historyNote: 'x' },
    );
    expect(valuesFor(orders)).toMatchObject({
      subtotalAmount: '0.00',
      discountAmount: '0.00',
      totalAmount: '130.00',
    });
  });
});

describe('OrdersService.createManualOrder blocklist', () => {
  const repo = { createManualOrder: jest.fn().mockResolvedValue({ orderId: id(5) }) };
  const blockedFraud = {
    findBlockedPhone: jest.fn().mockResolvedValue({ reason: 'Fake orders' }),
  } as unknown as AntiFraudService;
  const noFraudCheck = { scheduleForOrder: jest.fn() } as unknown as FraudCheckService;
  const service = new OrdersService(
    repo as unknown as OrdersRepository,
    blockedFraud,
    noFraudCheck,
  );

  beforeEach(() => repo.createManualOrder.mockClear());

  it('refuses a blocked phone for non-owners, even with a reason', async () => {
    await expect(
      service.createManualOrder(input({ blocklistOverrideReason: 'Known buyer' }), {
        id: adminId,
        role: 'manager',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(repo.createManualOrder).not.toHaveBeenCalled();
  });

  it('asks the owner for a reason, then allows it and records the override', async () => {
    await expect(
      service.createManualOrder(input(), { id: adminId, role: 'owner' }),
    ).rejects.toThrow(/override reason/i);

    await service.createManualOrder(input({ blocklistOverrideReason: 'Known buyer, verified' }), {
      id: adminId,
      role: 'owner',
    });
    expect(repo.createManualOrder).toHaveBeenCalledWith(expect.anything(), {
      adminId,
      historyNote: expect.stringMatching(/Phone order.*Blocklist override: Known buyer, verified/s),
    });
  });

  it('does not check overrides for a phone that is not blocked', async () => {
    const clean = new OrdersService(
      repo as unknown as OrdersRepository,
      {
        findBlockedPhone: jest.fn().mockResolvedValue(null),
      } as unknown as AntiFraudService,
      noFraudCheck,
    );
    await clean.createManualOrder(input({ source: 'whatsapp' }), { id: adminId, role: 'staff' });
    expect(repo.createManualOrder).toHaveBeenCalledWith(expect.anything(), {
      adminId,
      historyNote: 'Created manually (WhatsApp order)',
    });
  });

  it('records a custom order date in the history note', async () => {
    const clean = new OrdersService(
      repo as unknown as OrdersRepository,
      { findBlockedPhone: jest.fn().mockResolvedValue(null) } as unknown as AntiFraudService,
      noFraudCheck,
    );
    const orderDate = new Date(Date.now() - 86_400_000);
    orderDate.setUTCHours(8, 15, 0, 0); // 14:15 in Dhaka
    await clean.createManualOrder(input({ orderDate: orderDate.toISOString() }), {
      id: adminId,
      role: 'staff',
    });
    expect(repo.createManualOrder).toHaveBeenCalledWith(expect.anything(), {
      adminId,
      historyNote: expect.stringMatching(/Phone order\)\. Order date set to .*14:15/),
    });
  });
});

describe('OrdersService.createManualOrder fraud check', () => {
  const repo = { createManualOrder: jest.fn().mockResolvedValue({ orderId: id(5) }) };
  const fraud = {
    findBlockedPhone: jest.fn().mockResolvedValue(null),
  } as unknown as AntiFraudService;
  const scheduleForOrder = jest.fn();
  const service = new OrdersService(repo as unknown as OrdersRepository, fraud, {
    scheduleForOrder,
  } as unknown as FraudCheckService);
  const admin = { id: adminId, role: 'staff' };

  beforeEach(() => {
    scheduleForOrder.mockReset();
    repo.createManualOrder.mockClear();
  });

  it('schedules exactly one check for the new order', async () => {
    await service.createManualOrder(input(), admin);
    expect(scheduleForOrder).toHaveBeenCalledTimes(1);
    expect(scheduleForOrder).toHaveBeenCalledWith(id(5));
  });

  it('does not wait for the check to finish', async () => {
    scheduleForOrder.mockReturnValue(new Promise(() => undefined));
    await expect(service.createManualOrder(input(), admin)).resolves.toEqual({ orderId: id(5) });
  });
});
