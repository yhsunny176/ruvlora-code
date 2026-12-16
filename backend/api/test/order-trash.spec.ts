import { ConflictException } from '@nestjs/common';
import { OrdersRepository } from '../src/modules/orders/orders.repository';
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

describe('order trash, restore and permanent delete', () => {
  let order: Row;
  const inserted: Array<{ table: unknown; values: Row }> = [];
  const updated: Array<{ table: unknown; values: Row }> = [];
  let deleted: string[] = [];

  const setup = (status: string, deletedAt: Date | null = null) => {
    order = { id: id(1), orderNumber: 'RL-1', status, deletedAt };
    inserted.length = 0;
    updated.length = 0;
    deleted = [];
    const tx = {
      select: jest.fn(() => ({
        from: (table: unknown) => {
          if (table === orders) return chain(order.id === 'gone' ? [] : [order]);
          if (table === orderItems) return chain([{ variantId: id(2), quantity: 2 }]);
          if (table === productVariants) return chain([{ id: id(2), stockQuantity: 5 }]);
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
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(tx));
    jest.spyOn(db, 'delete').mockImplementation((() => ({
      where: () => ({
        returning: () => {
          const rows = order.deletedAt ? [{ id: order.id, orderNumber: order.orderNumber }] : [];
          deleted.push(...rows.map((r) => String(r.id)));
          return Promise.resolve(rows);
        },
      }),
    })) as never);
  };

  afterEach(() => jest.restoreAllMocks());

  const historyNotes = () =>
    inserted.filter((i) => i.table === orderStatusHistory).map((i) => i.values.note);

  it('cancels and restocks an active order before moving it to trash', async () => {
    setup('confirmed');
    const result = await new OrdersRepository().trashOrders([id(1)], adminId);

    expect(updated.find((u) => u.table === productVariants)?.values.stockQuantity).toBe(7);
    expect(inserted.find((i) => i.table === inventoryLogs)?.values).toMatchObject({
      changeType: 'order_cancelled_restock',
      quantityChange: 2,
    });
    const orderUpdates = updated.filter((u) => u.table === orders).map((u) => u.values);
    expect(orderUpdates[0]).toMatchObject({ status: 'cancelled', cancelReason: 'Moved to trash' });
    expect(orderUpdates[1]).toMatchObject({ deletedByAdminId: adminId });
    expect(orderUpdates[1]?.deletedAt).toBeInstanceOf(Date);
    expect(historyNotes()).toEqual(['Moved to trash', 'Moved to trash']);
    expect(result).toEqual({ done: [{ id: id(1), orderNumber: 'RL-1' }], skipped: [] });
  });

  it('moves a finished order to trash without touching stock', async () => {
    setup('delivered');
    await new OrdersRepository().trashOrders([id(1)], adminId);
    expect(updated.find((u) => u.table === productVariants)).toBeUndefined();
    expect(inserted.find((i) => i.table === inventoryLogs)).toBeUndefined();
    expect(historyNotes()).toEqual(['Moved to trash']);
  });

  it('skips an order that is already in trash', async () => {
    setup('cancelled', new Date());
    const result = await new OrdersRepository().trashOrders([id(1)], adminId);
    expect(result).toEqual({ done: [], skipped: [{ id: id(1), reason: 'Already in trash' }] });
    expect(updated).toHaveLength(0);
  });

  it('restores a trashed order and logs it', async () => {
    setup('cancelled', new Date());
    const result = await new OrdersRepository().restoreOrders([id(1)], adminId);
    expect(updated.find((u) => u.table === orders)?.values).toMatchObject({
      deletedAt: null,
      deletedByAdminId: null,
    });
    expect(historyNotes()).toEqual(['Restored from trash']);
    expect(result.done).toHaveLength(1);
  });

  it('only restores orders that are in trash', async () => {
    setup('pending');
    const result = await new OrdersRepository().restoreOrders([id(1)], adminId);
    expect(result.skipped).toEqual([{ id: id(1), reason: 'Not in trash' }]);
  });

  it('permanently deletes only orders that are in trash', async () => {
    setup('cancelled', new Date());
    expect(await new OrdersRepository().deleteOrdersPermanently([id(1)])).toEqual({
      done: [{ id: id(1), orderNumber: 'RL-1' }],
      skipped: [],
    });

    setup('pending');
    expect(await new OrdersRepository().deleteOrdersPermanently([id(1)])).toEqual({
      done: [],
      skipped: [{ id: id(1), reason: 'Move it to trash first' }],
    });
    expect(deleted).toEqual([]);
  });

  it('skips an unknown order in trash and restore, writing nothing', async () => {
    setup('pending');
    order.id = 'gone';
    const repo = new OrdersRepository();
    expect((await repo.trashOrders([id(7)], adminId)).skipped).toEqual([
      { id: id(7), reason: 'Order not found' },
    ]);
    expect((await repo.restoreOrders([id(7)], adminId)).skipped).toEqual([
      { id: id(7), reason: 'Order not found' },
    ]);
    expect(inserted).toEqual([]);
    expect(updated).toEqual([]);
  });

  it('does not touch the database when asked to delete no orders', async () => {
    setup('cancelled', new Date());
    expect(await new OrdersRepository().deleteOrdersPermanently([])).toEqual({
      done: [],
      skipped: [],
    });
    expect(db.delete).not.toHaveBeenCalled();
  });

  it('refuses status changes on an order in trash', async () => {
    setup('pending', new Date());
    await expect(
      new OrdersRepository().transitionOrderStatusAtomic(
        id(1),
        { status: 'confirmed', note: 'ok' },
        adminId,
        () => undefined,
      ),
    ).rejects.toThrow(ConflictException);
  });
});
