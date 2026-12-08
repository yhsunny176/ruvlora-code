import { ConflictException, NotFoundException } from '@nestjs/common';
import { BlocklistService, toAdminBlockedEntity } from '../src/modules/customers/blocklist.service';
import { CustomersService } from '../src/modules/customers/customers.service';
import {
  customerDirectorySearch,
  toCustomerListItem,
  type CustomerRawRow,
} from '../src/modules/customers/customers.query';
import { db } from '../src/database';

const id = '123e4567-e89b-12d3-a456-426614174010';
const adminId = '123e4567-e89b-12d3-a456-426614174011';
const createdAt = new Date('2026-12-08T04:00:00Z');

const entity = (overrides: Record<string, unknown> = {}) => ({
  id,
  type: 'phone',
  value: '01712345678',
  reason: 'Refused three parcels',
  blockedBy: adminId,
  createdAt,
  ...overrides,
});

/** Drizzle-like chain: builder methods return itself; awaiting yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['where', 'limit', 'offset', 'orderBy']) c[m] = () => c;
  c.returning = () => Promise.resolve(result);
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

const uniqueViolation = Object.assign(new Error('duplicate key'), { code: '23505' });

describe('toAdminBlockedEntity', () => {
  it('maps the row with an ISO date', () => {
    expect(toAdminBlockedEntity(entity() as never)).toEqual({
      id,
      type: 'phone',
      value: '01712345678',
      reason: 'Refused three parcels',
      blockedBy: adminId,
      createdAt: '2026-12-08T04:00:00.000Z',
    });
  });
});

describe('BlocklistService', () => {
  let selectRows: unknown[];
  let inserted: Record<string, unknown>[];
  let insertError: unknown;
  let deletedRows: unknown[];

  beforeEach(() => {
    selectRows = [];
    inserted = [];
    insertError = null;
    deletedRows = [{ id }];
    jest.spyOn(db, 'select').mockImplementation(() => ({ from: () => chain(selectRows) }) as never);
    jest.spyOn(db, 'insert').mockImplementation(
      () =>
        ({
          values: (values: Record<string, unknown>) => {
            inserted.push(values);
            if (insertError) return { returning: () => Promise.reject(insertError) };
            return chain([entity(values)]);
          },
        }) as never,
    );
    jest
      .spyOn(db, 'delete')
      .mockImplementation(() => ({ where: () => chain(deletedRows) }) as never);
  });

  afterEach(() => jest.restoreAllMocks());

  const service = () => new BlocklistService();

  it('lists entries with the total from the window count', async () => {
    selectRows = [{ ...entity(), total: 3 }];
    const list = await service().list({ page: 2, limit: 1 });
    expect(list).toEqual({
      items: [toAdminBlockedEntity(entity() as never)],
      total: 3,
      page: 2,
      limit: 1,
    });
  });

  it('reports a total of 0 for an empty page', async () => {
    const list = await service().list({ type: 'ip', page: 1, limit: 20 });
    expect(list.total).toBe(0);
    expect(list.items).toEqual([]);
  });

  it('adds an entry recording who blocked it and why', async () => {
    const created = await service().create(
      { type: 'phone', value: '01712345678', reason: 'Refused three parcels' },
      adminId,
    );
    expect(inserted[0]).toEqual({
      type: 'phone',
      value: '01712345678',
      reason: 'Refused three parcels',
      blockedBy: adminId,
    });
    expect(created.value).toBe('01712345678');
  });

  it('rejects a phone already blocked under its other spelling', async () => {
    selectRows = [{ id }];
    await expect(
      service().create({ type: 'phone', value: '01712345678', reason: 'Again' }, adminId),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(inserted).toHaveLength(0);
  });

  it('turns a unique-key race into a conflict', async () => {
    insertError = uniqueViolation;
    await expect(
      service().create({ type: 'ip', value: '203.0.113.10', reason: 'Bots' }, adminId),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('removes an entry', async () => {
    await expect(service().remove(id)).resolves.toEqual({ id });
  });

  it('404s when the entry is gone', async () => {
    deletedRows = [];
    await expect(service().remove(id)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('customers directory', () => {
  const customerId = '123e4567-e89b-12d3-a456-426614174020';
  const raw = (overrides: Record<string, unknown> = {}): CustomerRawRow => ({
    id: customerId,
    phone: '+8801712345678',
    fullName: 'Rahim Uddin',
    email: null,
    createdAt: '2026-11-01T06:00:00.000Z',
    district: 'Dhaka',
    totalOrders: '4',
    delivered: '2',
    cancelled: 1,
    returned: 0,
    open: 1,
    spent: '3450.00',
    lastOrderAt: new Date('2026-12-01T06:00:00Z'),
    isBlocked: false,
    totalRows: '7',
    ...overrides,
  });

  afterEach(() => jest.restoreAllMocks());

  it('maps a row: local phone, numbers, ISO dates', () => {
    expect(toCustomerListItem(raw())).toEqual({
      id: customerId,
      phone: '01712345678',
      name: 'Rahim Uddin',
      email: null,
      district: 'Dhaka',
      orders: { total: 4, delivered: 2, cancelled: 1, returned: 0, open: 1 },
      totalSpent: 3450,
      lastOrderAt: '2026-12-01T06:00:00.000Z',
      isBlocked: false,
      createdAt: '2026-11-01T06:00:00.000Z',
    });
    expect(toCustomerListItem(raw({ lastOrderAt: null })).lastOrderAt).toBeNull();
  });

  it('reads a phone fragment as digits and anything else as a name', () => {
    expect(customerDirectorySearch('+880 1712')).toEqual({ kind: 'phone', digits: '01712' });
    expect(customerDirectorySearch('5678')).toEqual({ kind: 'phone', digits: '5678' });
    expect(customerDirectorySearch('Rahim')).toEqual({ kind: 'name', text: 'Rahim' });
  });

  it('lists customers with the total from the window count', async () => {
    jest.spyOn(db, 'execute').mockResolvedValue({ rows: [raw()] } as never);
    const service = new CustomersService(new BlocklistService());
    const list = await service.list({ page: 1, limit: 20, sort: 'recent', segment: 'all' });
    expect(list.total).toBe(7);
    expect(list.items[0]?.phone).toBe('01712345678');
  });

  it('reads the stat-card counts as numbers', async () => {
    jest
      .spyOn(db, 'execute')
      .mockResolvedValue({ rows: [{ total: '19', repeat: '3', risky: 2, blocked: '1' }] } as never);
    await expect(new CustomersService(new BlocklistService()).stats()).resolves.toEqual({
      total: 19,
      repeat: 3,
      risky: 2,
      blocked: 1,
    });
  });

  it('returns the detail with order history newest first', async () => {
    jest.spyOn(db, 'execute').mockResolvedValue({
      rows: [
        raw({
          address: 'House 1, Road 2',
          city: 'Mirpur',
          block: null,
          recentOrders: [
            {
              id,
              orderNumber: 'RV-1001',
              status: 'returned',
              totalAmount: '1270.00',
              cancelReason: 'Refused at door',
              createdAt: '2026-12-01T06:00:00+00:00',
            },
          ],
        }),
      ],
    } as never);
    const detail = await new CustomersService(new BlocklistService()).detail(customerId);
    expect(detail.recentOrders).toEqual([
      {
        id,
        orderNumber: 'RV-1001',
        status: 'returned',
        totalAmount: 1270,
        cancelReason: 'Refused at door',
        createdAt: '2026-12-01T06:00:00.000Z',
      },
    ]);
    expect(detail.address).toBe('House 1, Road 2');
    expect(detail.block).toBeNull();
  });

  it('404s for an unknown customer', async () => {
    jest.spyOn(db, 'execute').mockResolvedValue({ rows: [] } as never);
    await expect(
      new CustomersService(new BlocklistService()).detail(customerId),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('blocks a customer by adding their local phone to the blocklist', async () => {
    jest
      .spyOn(db, 'select')
      .mockImplementation(() => ({ from: () => chain([{ phone: '+8801712345678' }]) }) as never);
    const blocklist = new BlocklistService();
    const create = jest.spyOn(blocklist, 'create').mockResolvedValue({} as never);
    await new CustomersService(blocklist).block(customerId, 'Fake orders', adminId);
    expect(create).toHaveBeenCalledWith(
      { type: 'phone', value: '01712345678', reason: 'Fake orders' },
      adminId,
    );
  });

  it('unblocks by removing every spelling of the phone; 404 when not blocked', async () => {
    jest
      .spyOn(db, 'select')
      .mockImplementation(() => ({ from: () => chain([{ phone: '01712345678' }]) }) as never);
    let removed: unknown[] = [{ id }];
    jest.spyOn(db, 'delete').mockImplementation(() => ({ where: () => chain(removed) }) as never);
    const service = new CustomersService(new BlocklistService());
    await expect(service.unblock(customerId)).resolves.toEqual({
      id: customerId,
      isBlocked: false,
    });
    removed = [];
    await expect(service.unblock(customerId)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('adding and deleting customers', () => {
  const customerId = '123e4567-e89b-12d3-a456-426614174030';
  let selectQueue: unknown[][];
  let inserted: Record<string, unknown>[];
  let insertError: unknown;
  let deleted: number;

  beforeEach(() => {
    selectQueue = [];
    inserted = [];
    insertError = null;
    deleted = 0;
    jest
      .spyOn(db, 'select')
      .mockImplementation(() => ({ from: () => chain(selectQueue.shift() ?? []) }) as never);
    jest.spyOn(db, 'insert').mockImplementation(
      () =>
        ({
          values: (values: Record<string, unknown>) => {
            inserted.push(values);
            if (insertError) return { returning: () => Promise.reject(insertError) };
            return chain([{ id: customerId }]);
          },
        }) as never,
    );
    jest.spyOn(db, 'delete').mockImplementation(
      () =>
        ({
          where: () => {
            deleted += 1;
            return chain([{ id: customerId }]);
          },
        }) as never,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  const service = () => new CustomersService(new BlocklistService());
  const input = {
    name: 'Rahim Uddin',
    phone: '01712345678',
    email: null,
    address: 'House 1, Road 2',
    city: 'Mirpur',
  };

  it('adds a customer with the phone in 01… form', async () => {
    await expect(service().create(input)).resolves.toEqual({ id: customerId });
    expect(inserted[0]).toEqual({
      phone: '01712345678',
      fullName: 'Rahim Uddin',
      email: null,
      defaultAddress: 'House 1, Road 2',
      defaultCity: 'Mirpur',
    });
  });

  it('rejects a phone saved under any spelling', async () => {
    selectQueue = [[{ id: 'existing' }]];
    await expect(service().create(input)).rejects.toBeInstanceOf(ConflictException);
    expect(inserted).toHaveLength(0);
  });

  it('turns a unique-key race into a conflict', async () => {
    insertError = uniqueViolation;
    await expect(service().create(input)).rejects.toBeInstanceOf(ConflictException);
  });

  it('deletes a customer with no orders', async () => {
    selectQueue = [[{ id: customerId }], [{ count: 0 }]];
    await expect(service().remove(customerId)).resolves.toEqual({ id: customerId });
    expect(deleted).toBe(1);
  });

  it('refuses to delete a customer who has orders (Trash included)', async () => {
    selectQueue = [[{ id: customerId }], [{ count: 2 }]];
    await expect(service().remove(customerId)).rejects.toThrow(
      'This customer has 2 orders and can’t be deleted. Block them instead.',
    );
    expect(deleted).toBe(0);
  });

  it('404s for an unknown customer', async () => {
    selectQueue = [[]];
    await expect(service().remove(customerId)).rejects.toBeInstanceOf(NotFoundException);
  });
});
