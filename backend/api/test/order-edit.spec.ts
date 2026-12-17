import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AdminOrderEditDetailsSchema, AdminOrderEditItemsSchema } from '@ruvlora/shared';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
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
import {
  addCustomerPhone,
  findCustomerIdByPhone,
} from '../src/modules/customers/customer-contacts';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;
const adminId = id(90);
const A = id(11);
const B = id(12);

type Row = Record<string, unknown>;

function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['innerJoin', 'leftJoin', 'where', 'limit', 'for', 'orderBy', 'groupBy']) {
    c[m] = () => c;
  }
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

describe('order editing', () => {
  let order: Row;
  let stock: Record<string, number>;
  let existingCustomer: Row | null;
  let oldLines: Row[];
  /** Lets a test hide or deactivate variant rows. */
  let variantRows: (rows: Row[]) => Row[];
  let zoneRows: Row[] | null;
  let orderRows: Row[] | null;
  const paidLine = (quantity: number) => ({ variantId: A, quantity });
  const paidA: Row = {
    variantId: A,
    quantity: 2,
    unitPrice: '2250.00',
    originalUnitPrice: '2500.00',
    productName: 'Rayhaan Lion',
    variantVolumeMl: 100,
    variantLabel: '100 ml',
    sku: 'RL-100',
    isGift: false,
  };
  const inserted: Array<{ table: unknown; values: Row }> = [];
  const updated: Array<{ table: unknown; values: Row }> = [];
  const deleted: unknown[] = [];

  const setup = (overrides: Row = {}) => {
    order = {
      id: id(1),
      orderNumber: 'RL-1',
      status: 'confirmed',
      deletedAt: null,
      customerName: 'Rahim',
      customerPhone: '01712345678',
      customerEmail: null,
      deliveryAddress: 'House 1',
      deliveryCity: 'Dhanmondi',
      deliveryDistrict: 'Dhaka',
      deliveryZoneId: id(30),
      adminNotes: null,
      courierNotes: null,
      subtotalAmount: '4500.00',
      discountAmount: '0.00',
      deliveryCharge: '80.00',
      totalAmount: '4580.00',
      ...overrides,
    };
    stock = { [A]: 5, [B]: 10 };
    existingCustomer = null;
    oldLines = [paidA];
    variantRows = (rows) => rows;
    zoneRows = null;
    orderRows = null;
    inserted.length = 0;
    updated.length = 0;
    deleted.length = 0;
    const tx = {
      select: jest.fn(() => ({
        from: (table: unknown) => {
          if (table === orders) return chain(orderRows ?? [order]);
          if (table === orderItems) return chain(oldLines);
          if (table === productVariants) {
            return chain(
              variantRows([
                {
                  id: A,
                  sku: 'RL-100',
                  volumeMl: 100,
                  variantType: 'full_presentation',
                  price: '2600.00', // price went up since the order
                  discountType: null,
                  discountValue: null,
                  stockQuantity: stock[A],
                  isActive: true,
                  productName: 'Rayhaan Lion',
                },
                {
                  id: B,
                  sku: 'KQ-100',
                  volumeMl: 100,
                  variantType: 'tester_unit',
                  price: '4500.00',
                  discountType: 'flat',
                  discountValue: '300',
                  stockQuantity: stock[B],
                  isActive: true,
                  productName: 'Khamrah Qahwa',
                },
              ]),
            );
          }
          if (table === deliveryZones) {
            return chain(
              zoneRows ?? [
                { id: id(30), name: 'Inside Dhaka', charge: '80.00', isActive: true },
                { id: id(31), name: 'Outside Dhaka', charge: '150.00', isActive: true },
                { id: id(32), name: 'Sub Dhaka', charge: '100.00', isActive: true },
              ],
            );
          }
          if (table === customers) return chain(existingCustomer ? [existingCustomer] : []);
          return chain([]);
        },
      })),
      insert: jest.fn((table: unknown) => ({
        values: (values: Row) => {
          inserted.push({ table, values });
          const result = chain(undefined) as Record<string, unknown>;
          result.returning = () => Promise.resolve(table === customers ? [{ id: id(40) }] : []);
          return result;
        },
      })),
      update: jest.fn((table: unknown) => ({
        set: (values: Row) => {
          updated.push({ table, values });
          return { where: () => Promise.resolve(undefined) };
        },
      })),
      delete: jest.fn((table: unknown) => ({
        where: () => {
          deleted.push(table);
          return Promise.resolve(undefined);
        },
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(tx));
  };

  afterEach(() => jest.restoreAllMocks());

  const orderUpdate = () => updated.find((u) => u.table === orders)?.values;
  const history = () => inserted.find((i) => i.table === orderStatusHistory)?.values;
  const expectNothingWritten = () => {
    expect(inserted).toEqual([]);
    expect(updated).toEqual([]);
    expect(deleted).toEqual([]);
  };

  describe('details', () => {
    const edit = (input: Record<string, unknown>) =>
      new OrdersRepository().editOrderDetails(
        id(1),
        AdminOrderEditDetailsSchema.parse(input),
        adminId,
      );

    it('updates only what changed and logs it', async () => {
      setup();
      const result = await edit({ customerName: 'Rahim Uddin', adminNotes: 'Call after 6pm' });
      expect(orderUpdate()).toMatchObject({
        customerName: 'Rahim Uddin',
        adminNotes: 'Call after 6pm',
      });
      expect(orderUpdate()).not.toHaveProperty('deliveryAddress');
      expect(history()).toMatchObject({
        note: 'Edited: name, order note',
        changedByAdminId: adminId,
      });
      expect(result.changed).toEqual(['name', 'order note']);
    });

    it('changes the order date (not the order number) and logs old and new', async () => {
      setup({ createdAt: new Date('2026-12-01T04:00:00.000Z') });
      const result = await edit({ orderDate: '2026-11-28T08:15:00.000Z' });
      expect(orderUpdate()).toMatchObject({ createdAt: new Date('2026-11-28T08:15:00.000Z') });
      expect(orderUpdate()).not.toHaveProperty('orderNumber');
      expect(result.changed).toEqual(['order date (1 Dec 2026, 10:00 -> 28 Nov 2026, 14:15)']);
    });

    it('ignores an order date equal to the current one', async () => {
      setup({ createdAt: new Date('2026-12-01T04:00:00.000Z') });
      const result = await edit({ orderDate: '2026-12-01T10:00:00+06:00' });
      expect(result.changed).toEqual([]);
      expect(updated).toHaveLength(0);
    });

    it('does nothing when the values are the same', async () => {
      setup();
      const result = await edit({ customerName: 'Rahim' });
      expect(result.changed).toEqual([]);
      expect(updated).toHaveLength(0);
      expect(history()).toBeUndefined();
    });

    it('moves the order to the district zone and re-prices delivery while confirmed', async () => {
      setup();
      await edit({ deliveryDistrict: 'Chattogram' });
      expect(orderUpdate()).toMatchObject({
        deliveryZoneId: id(31),
        deliveryCharge: '150.00',
        totalAmount: '4650.00',
      });
    });

    it('moves a Dhaka order to Sub Dhaka when only the area changes to Savar', async () => {
      setup();
      await edit({ deliveryCity: 'Savar' });
      expect(orderUpdate()).toMatchObject({
        deliveryCity: 'Savar',
        deliveryZoneId: id(32),
        deliveryCharge: '100.00',
        totalAmount: '4600.00',
      });
    });

    it('moves the order to Sub Dhaka for Gazipur', async () => {
      setup();
      await edit({ deliveryDistrict: 'Gazipur', deliveryCity: 'Tongi' });
      expect(orderUpdate()).toMatchObject({ deliveryZoneId: id(32), deliveryCharge: '100.00' });
    });

    it('keeps the charge when the order is already shipped', async () => {
      setup({ status: 'shipped' });
      await edit({ deliveryDistrict: 'Chattogram' });
      expect(orderUpdate()).toMatchObject({ deliveryZoneId: id(31) });
      expect(orderUpdate()).not.toHaveProperty('deliveryCharge');
    });

    it('re-links the order to the customer of a new phone (creating it if needed)', async () => {
      setup();
      await edit({ customerPhone: '+8801812345678' });
      expect(inserted.find((i) => i.table === customers)?.values).toMatchObject({
        phone: '01812345678',
      });
      expect(orderUpdate()).toMatchObject({ customerPhone: '01812345678', customerId: id(40) });
    });

    it('re-links the order to the existing owner of a new phone without creating a customer', async () => {
      setup();
      jest.mocked(addCustomerPhone).mockClear();
      jest.mocked(findCustomerIdByPhone).mockResolvedValueOnce(id(41));
      await edit({ customerPhone: '01812345678' });
      expect(inserted.find((i) => i.table === customers)).toBeUndefined();
      expect(addCustomerPhone).not.toHaveBeenCalled();
      expect(orderUpdate()).toMatchObject({ customerPhone: '01812345678', customerId: id(41) });
      expect(history()?.note).toBe('Edited: phone');
    });

    it('refuses edits while the order is in the trash', async () => {
      setup({ deletedAt: new Date() });
      await expect(edit({ customerName: 'X Y' })).rejects.toThrow(ConflictException);
    });

    it('returns 404 for an unknown order', async () => {
      setup();
      orderRows = [];
      await expect(edit({ customerName: 'X Y' })).rejects.toThrow(NotFoundException);
      expectNothingWritten();
    });

    it('refuses a district with no active zone and changes nothing', async () => {
      setup();
      zoneRows = [{ id: id(30), name: 'Inside Dhaka', charge: '80.00', isActive: true }];
      await expect(edit({ deliveryDistrict: 'Chattogram' })).rejects.toThrow(
        new BadRequestException('No active delivery zone for the district "Chattogram".'),
      );
      expectNothingWritten();
    });

    it('keeps zone and charge when the new area is still in the same zone', async () => {
      setup();
      await edit({ deliveryCity: 'Gulshan' });
      expect(orderUpdate()).toEqual(expect.objectContaining({ deliveryCity: 'Gulshan' }));
      expect(orderUpdate()).not.toHaveProperty('deliveryZoneId');
      expect(orderUpdate()).not.toHaveProperty('deliveryCharge');
      expect(history()?.note).toBe('Edited: area');
    });
  });

  describe('items', () => {
    const edit = (input: Record<string, unknown>) =>
      new OrdersRepository().editOrderItems(id(1), AdminOrderEditItemsSchema.parse(input), adminId);

    it('moves stock by the difference, keeps sold prices and recomputes totals', async () => {
      setup();
      const result = await edit({
        items: [
          { variantId: A, quantity: 3 },
          { variantId: B, quantity: 1 },
        ],
        discount: { type: 'fixed_amount', value: 100 },
      });

      const stockUpdates = updated
        .filter((u) => u.table === productVariants)
        .map((u) => u.values.stockQuantity);
      expect(stockUpdates).toEqual([4, 9]); // A: 5 - 1, B: 10 - 1
      const logs = inserted.filter((i) => i.table === inventoryLogs).map((i) => i.values);
      expect(logs.map((l) => [l.changeType, l.quantityChange])).toEqual([
        ['order_edit_adjust', -1],
        ['order_edit_adjust', -1],
      ]);
      expect(deleted).toEqual([orderItems]);

      const lines = inserted.filter((i) => i.table === orderItems).map((i) => i.values);
      expect(lines[0]).toMatchObject({
        variantId: A,
        unitPrice: '2250.00',
        quantity: 3,
        totalPrice: '6750.00',
      });
      expect(lines[1]).toMatchObject({
        variantId: B,
        unitPrice: '4200.00',
        originalUnitPrice: '4500.00',
        variantLabel: '100 ml · Tester Unit',
      });
      expect(orderUpdate()).toMatchObject({
        subtotalAmount: '10950.00',
        discountAmount: '100.00',
        couponId: null,
        deliveryCharge: '80.00',
        totalAmount: '10930.00',
      });
      expect(String(history()?.note)).toContain('Rayhaan Lion 2 -> 3');
      expect(String(history()?.note)).toContain('total 4580.00 -> 10930.00 BDT');
      expect(result.totalAmount).toBe(10930);
    });

    it('returns stock for a removed line and accepts a new delivery charge', async () => {
      setup();
      await edit({ items: [{ variantId: B, quantity: 1 }], discount: null, deliveryCharge: 0 });
      const byVariant = updated
        .filter((u) => u.table === productVariants)
        .map((u) => u.values.stockQuantity);
      expect(byVariant).toEqual([7, 9]); // A gets 2 back, B loses 1
      expect(orderUpdate()).toMatchObject({ deliveryCharge: '0.00', totalAmount: '4200.00' });
    });

    it('refuses to oversell and changes nothing', async () => {
      setup();
      await expect(
        edit({ items: [{ variantId: B, quantity: 11 }], discount: null }),
      ).rejects.toThrow(/only 10 more available/);
      expect(updated).toHaveLength(0);
      expect(deleted).toHaveLength(0);
    });

    it('keeps gifts free, prices a new gift at 0 and moves stock by paid + gift together', async () => {
      setup();
      oldLines = [
        paidA,
        { ...paidA, quantity: 1, unitPrice: '0.00', originalUnitPrice: '2500.00', isGift: true },
      ];
      await edit({
        items: [
          { variantId: A, quantity: 2 },
          { variantId: A, quantity: 1, isGift: true },
          { variantId: B, quantity: 1, isGift: true },
        ],
        discount: null,
      });

      // A: 3 before, 3 after -> untouched; B: new gift takes 1.
      const stockUpdates = updated
        .filter((u) => u.table === productVariants)
        .map((u) => u.values.stockQuantity);
      expect(stockUpdates).toEqual([9]);
      const lines = inserted.filter((i) => i.table === orderItems).map((i) => i.values);
      expect(lines).toEqual([
        expect.objectContaining({
          variantId: A,
          isGift: false,
          unitPrice: '2250.00',
          totalPrice: '4500.00',
        }),
        expect.objectContaining({
          variantId: A,
          isGift: true,
          unitPrice: '0.00',
          originalUnitPrice: '2500.00',
          totalPrice: '0.00',
        }),
        expect.objectContaining({
          variantId: B,
          isGift: true,
          unitPrice: '0.00',
          originalUnitPrice: '4500.00',
          totalPrice: '0.00',
        }),
      ]);
      expect(orderUpdate()).toMatchObject({ subtotalAmount: '4500.00', totalAmount: '4580.00' });
      expect(String(history()?.note)).toContain(
        'Gift: 1 × Rayhaan Lion (100 ml), 1 × Khamrah Qahwa',
      );
    });

    it('checks stock for paid and gift lines of one variant as a sum', async () => {
      setup();
      // A held 2; 4 paid + 4 gift needs 6 more, only 5 in stock.
      await expect(
        edit({
          items: [
            { variantId: A, quantity: 4 },
            { variantId: A, quantity: 4, isGift: true },
          ],
          discount: null,
        }),
      ).rejects.toThrow(/only 5 more available/);
      expect(updated).toHaveLength(0);
    });

    it('charges a gift its special price and refuses one above its worth', async () => {
      setup();
      await edit({
        items: [paidLine(2), { variantId: B, quantity: 1, isGift: true, giftPrice: 300 }],
        discount: null,
      });
      const lines = inserted.filter((i) => i.table === orderItems).map((i) => i.values);
      expect(lines[1]).toMatchObject({
        isGift: true,
        unitPrice: '300.00',
        originalUnitPrice: '4500.00',
        totalPrice: '300.00',
      });
      expect(orderUpdate()).toMatchObject({ subtotalAmount: '4800.00' });
      expect(String(history()?.note)).toContain(
        'Khamrah Qahwa (100 ml · Tester Unit) at 300.00 BDT each',
      );

      setup();
      await expect(
        edit({
          items: [{ variantId: A, quantity: 2, isGift: true, giftPrice: 2501 }],
          discount: null,
        }),
      ).rejects.toThrow(/more than its price/);
      expect(updated).toHaveLength(0);
    });

    it('turns a paid line into a free gift', async () => {
      setup();
      await edit({ items: [{ variantId: A, quantity: 2, isGift: true }], discount: null });
      expect(updated.filter((u) => u.table === productVariants)).toHaveLength(0);
      expect(inserted.find((i) => i.table === orderItems)?.values).toMatchObject({
        isGift: true,
        unitPrice: '0.00',
        originalUnitPrice: '2500.00',
      });
      expect(orderUpdate()).toMatchObject({ subtotalAmount: '0.00', totalAmount: '80.00' });
    });

    it('refuses product changes once shipped', async () => {
      setup({ status: 'shipped' });
      await expect(
        edit({ items: [{ variantId: A, quantity: 1 }], discount: null }),
      ).rejects.toThrow(ConflictException);
    });

    it('returns 404 for an unknown order and refuses one in the trash', async () => {
      setup();
      orderRows = [];
      await expect(edit({ items: [paidLine(1)], discount: null })).rejects.toThrow(
        NotFoundException,
      );
      setup({ deletedAt: new Date() });
      await expect(edit({ items: [paidLine(1)], discount: null })).rejects.toThrow(/in the trash/);
      expectNothingWritten();
    });

    it('refuses adding a variant that was deleted, changing nothing', async () => {
      setup();
      variantRows = (rows) => rows.filter((r) => r.id !== B);
      await expect(
        edit({ items: [paidLine(2), { variantId: B, quantity: 1 }], discount: null }),
      ).rejects.toThrow(new NotFoundException('A selected product variant no longer exists'));
      expectNothingWritten();
    });

    it('refuses adding an inactive variant but keeps one already on the order', async () => {
      setup();
      variantRows = (rows) => rows.map((r) => ({ ...r, isActive: false }));
      await expect(
        edit({ items: [paidLine(2), { variantId: B, quantity: 1 }], discount: null }),
      ).rejects.toThrow(new NotFoundException('"Khamrah Qahwa" is no longer available'));
      expectNothingWritten();

      // A is inactive too, but it is already on the order, so its quantity can still change.
      await edit({ items: [paidLine(3)], discount: null });
      expect(updated.find((u) => u.table === productVariants)?.values).toMatchObject({
        stockQuantity: 4,
      });
    });

    it('applies a percentage discount to the new subtotal', async () => {
      setup();
      await edit({ items: [paidLine(2)], discount: { type: 'percentage', value: 10 } });
      expect(orderUpdate()).toMatchObject({
        subtotalAmount: '4500.00',
        discountAmount: '450.00',
        totalAmount: '4130.00',
      });
      // Same quantity: no stock moves and the note says so only through the totals.
      expect(updated.filter((u) => u.table === productVariants)).toEqual([]);
      expect(history()?.note).toBe('Products edited (total 4580.00 -> 4130.00 BDT)');
    });
  });
});
