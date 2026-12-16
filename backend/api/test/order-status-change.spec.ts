import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
import { OrdersService } from '../src/modules/orders/orders.service';
import { db } from '../src/database';
import {
  inventoryLogs,
  orderItems,
  orderStatusHistory,
  orders,
  productVariants,
} from '../src/database/schema';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;
const adminId = id(90);

type Row = Record<string, unknown>;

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

describe('order status changes (any status to any status)', () => {
  /** Orders by id; each transaction locks and reads the one being changed. */
  let ordersById: Map<string, Row>;
  let stock: number;
  let current: string;
  /** Bulk: each new transaction works on the next id in this queue. */
  let queue: string[] = [];
  const inserted: Array<{ table: unknown; values: Row }> = [];
  const updated: Array<{ table: unknown; values: Row }> = [];

  const setup = (list: Row[], stockQuantity = 5) => {
    ordersById = new Map(list.map((o) => [String(o.id), o]));
    stock = stockQuantity;
    inserted.length = 0;
    updated.length = 0;
    const tx = {
      select: jest.fn(() => ({
        from: (table: unknown) => {
          if (table === orders)
            return chain(ordersById.has(current) ? [ordersById.get(current)] : []);
          if (table === orderItems)
            return chain([
              { variantId: id(2), quantity: 2, productName: 'Rayhaan Lion', variantVolumeMl: 100 },
            ]);
          if (table === productVariants) return chain([{ id: id(2), stockQuantity: stock }]);
          return chain([]);
        },
      })),
      insert: jest.fn((table: unknown) => ({
        values: (values: Row) => {
          inserted.push({ table, values });
          return chain(undefined);
        },
      })),
      update: jest.fn((table: unknown) => ({
        set: (values: Row) => {
          updated.push({ table, values });
          return { where: () => Promise.resolve(undefined) };
        },
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => {
      if (queue.length) current = queue.shift()!;
      return cb(tx);
    });
  };

  afterEach(() => jest.restoreAllMocks());

  const service = () =>
    new OrdersService(new OrdersRepository(), {} as AntiFraudService, {} as FraudCheckService);
  const order = (n: number, status: string, deletedAt: Date | null = null) => ({
    id: id(n),
    orderNumber: `RL-${n}`,
    status,
    deletedAt,
  });
  const change = (n: number, status: string, note?: string) => {
    current = id(n);
    return service().updateOrderStatus(
      id(n),
      { status: status as never, ...(note ? { note } : {}) },
      adminId,
    );
  };
  const stockUpdate = () => updated.find((u) => u.table === productVariants)?.values;
  const stockLog = () => inserted.find((i) => i.table === inventoryLogs)?.values;
  const history = () => inserted.filter((i) => i.table === orderStatusHistory).map((i) => i.values);

  it('jumps straight from pending to delivered with a default note and no stock change', async () => {
    setup([order(1, 'pending')]);
    await change(1, 'delivered');
    expect(stockUpdate()).toBeUndefined();
    expect(updated.find((u) => u.table === orders)?.values).toMatchObject({ status: 'delivered' });
    expect(history()).toEqual([
      expect.objectContaining({
        fromStatus: 'pending',
        toStatus: 'delivered',
        note: 'Marked as Delivered',
        changedByAdminId: adminId,
      }),
    ]);
  });

  it('accepts the new processing status', async () => {
    setup([order(1, 'confirmed')]);
    await change(1, 'processing', 'Packing now');
    expect(history()[0]).toMatchObject({ toStatus: 'processing', note: 'Packing now' });
  });

  it('takes the items from stock again when a cancelled order is reopened', async () => {
    setup([order(1, 'cancelled')], 5);
    await change(1, 'processing');
    expect(stockUpdate()).toMatchObject({ stockQuantity: 3 });
    expect(stockLog()).toMatchObject({
      changeType: 'order_reopened_reserve',
      quantityChange: -2,
      previousStock: 5,
      newStock: 3,
      referenceId: id(1),
    });
  });

  it('refuses to reopen when there is not enough stock, changing nothing', async () => {
    setup([order(1, 'returned')], 1);
    await expect(change(1, 'shipped')).rejects.toThrow(ConflictException);
    await expect(change(1, 'shipped')).rejects.toThrow(
      /Not enough stock for "Rayhaan Lion \(100ml\)": needs 2, only 1 left/,
    );
    expect(updated).toHaveLength(0);
    expect(inserted).toHaveLength(0);
  });

  it('does not restock twice when moving between cancelled and returned', async () => {
    setup([order(1, 'cancelled')]);
    await change(1, 'returned', 'Came back from courier');
    expect(stockUpdate()).toBeUndefined();
  });

  it('still restocks when a delivered order is returned', async () => {
    setup([order(1, 'delivered')], 5);
    await change(1, 'returned', 'Damaged box');
    expect(stockUpdate()).toMatchObject({ stockQuantity: 7 });
    expect(stockLog()).toMatchObject({ changeType: 'order_returned_restock' });
  });

  it('rejects moving an order to the status it already has', async () => {
    setup([order(1, 'shipped')]);
    await expect(change(1, 'shipped')).rejects.toThrow(ConflictException);
  });

  it('saves the courier note given with a status change, and leaves it alone when none is sent', async () => {
    setup([order(1, 'confirmed')]);
    current = id(1);
    await service().updateOrderStatus(
      id(1),
      { status: 'shipped', courierNotes: 'Fragile, call first' },
      adminId,
    );
    expect(updated.find((u) => u.table === orders)?.values).toMatchObject({
      status: 'shipped',
      courierNotes: 'Fragile, call first',
    });

    setup([order(1, 'confirmed')]);
    await change(1, 'shipped');
    expect(updated.find((u) => u.table === orders)?.values).not.toHaveProperty('courierNotes');
  });

  it('returns 404 for an unknown order and writes nothing', async () => {
    setup([]);
    await expect(change(9, 'confirmed')).rejects.toThrow(NotFoundException);
    expect(inserted).toEqual([]);
    expect(updated).toEqual([]);
  });

  describe('bulk', () => {
    const bulk = (ids: number[], status: string, note?: string) => {
      queue = ids.map(id);
      return service().bulkUpdateOrderStatus(
        { ids: ids.map(id), status: status as never, ...(note ? { note } : {}) },
        adminId,
      );
    };

    it('changes each order on its own and reports the ones it skipped', async () => {
      setup([
        order(1, 'confirmed'),
        order(2, 'shipped'),
        order(3, 'pending', new Date()),
        order(4, 'cancelled'),
      ]);
      stock = 1;

      const result = await bulk([1, 2, 3, 4, 5], 'shipped');

      expect(result.done).toEqual([{ id: id(1), orderNumber: 'RL-1' }]);
      expect(result.skipped).toEqual([
        { id: id(2), reason: 'RL-2 is already Shipped' },
        { id: id(3), reason: 'RL-3 is in the trash' },
        {
          id: id(4),
          reason: expect.stringMatching(
            /^RL-4: Not enough stock for "Rayhaan Lion \(100ml\)": needs 2, only 1 left/,
          ),
        },
        { id: id(5), reason: 'Order not found' },
      ]);
      expect(history()).toEqual([
        expect.objectContaining({ fromStatus: 'confirmed', toStatus: 'shipped' }),
      ]);
    });

    it('hides unexpected errors as "Could not update", logs them and goes on', async () => {
      setup([order(1, 'confirmed'), order(2, 'confirmed')]);
      const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const realTx = (db.transaction as jest.Mock).getMockImplementation()!;
      let calls = 0;
      (db.transaction as jest.Mock).mockImplementation(async (cb: unknown) => {
        calls += 1;
        if (calls === 1) {
          if (queue.length) current = queue.shift()!;
          throw new Error('connection reset');
        }
        return realTx(cb);
      });

      const result = await bulk([1, 2], 'shipped');

      expect(result.skipped).toEqual([{ id: id(1), reason: 'Could not update' }]);
      expect(result.done).toEqual([{ id: id(2), orderNumber: 'RL-2' }]);
      expect(logged).toHaveBeenCalled();
    });
  });
});
