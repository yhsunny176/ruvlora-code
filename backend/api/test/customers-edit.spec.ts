import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { db } from '../src/database';
import * as contacts from '../src/modules/customers/customer-contacts';
import { BlocklistService } from '../src/modules/customers/blocklist.service';
import { CustomersService } from '../src/modules/customers/customers.service';

jest.mock('../src/modules/customers/customer-contacts');
const mocked = jest.mocked(contacts);

const customerId = '123e4567-e89b-12d3-a456-426614174050';
const phoneA = '123e4567-e89b-12d3-a456-426614174051';
const phoneB = '123e4567-e89b-12d3-a456-426614174052';
const adminId = '123e4567-e89b-12d3-a456-426614174053';

/** Drizzle-like chain: builder methods return itself; awaiting yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['where', 'limit', 'orderBy', 'for', 'set', 'values']) c[m] = () => c;
  c.returning = () => Promise.resolve(result);
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

describe('CustomersService edits', () => {
  /** Results for successive `db.select()` calls. */
  let selects: unknown[][];
  let inserted: unknown[];
  let deleted: number;

  beforeEach(() => {
    jest.resetAllMocks();
    selects = [];
    inserted = [];
    deleted = 0;
    jest
      .spyOn(db, 'transaction')
      .mockImplementation((cb: never) => (cb as (tx: typeof db) => unknown)(db) as never);
    jest
      .spyOn(db, 'select')
      .mockImplementation(() => ({ from: () => chain(selects.shift() ?? []) }) as never);
    jest.spyOn(db, 'insert').mockImplementation(
      () =>
        ({
          values: (v: unknown) => {
            inserted.push(v);
            return chain([{ id: customerId }]);
          },
        }) as never,
    );
    jest.spyOn(db, 'update').mockImplementation(() => chain([{ id: customerId }]) as never);
    jest.spyOn(db, 'delete').mockImplementation(() => {
      deleted += 1;
      return chain([{ id: phoneB }]) as never;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  const blocklist = () => new BlocklistService();
  const service = (b = blocklist()) => new CustomersService(b);
  const input = {
    name: 'Rahim',
    phone: '01712345678',
    email: null,
    address: 'House 1, Road 2',
    city: 'Mirpur',
    district: 'Dhaka',
  };

  it('adds a customer with a primary number and their address', async () => {
    mocked.findCustomerIdByPhone.mockResolvedValue(null);
    await expect(service().create(input)).resolves.toEqual({ id: customerId });
    expect(mocked.addCustomerPhone).toHaveBeenCalledWith(db, customerId, {
      phone: '01712345678',
      isPrimary: true,
    });
    expect(mocked.rememberCustomerAddress).toHaveBeenCalledWith(
      db,
      customerId,
      { district: 'Dhaka', city: 'Mirpur', address: 'House 1, Road 2' },
      null,
    );
  });

  it('skips the address when none is given', async () => {
    mocked.findCustomerIdByPhone.mockResolvedValue(null);
    await service().create({ ...input, address: null });
    expect(mocked.rememberCustomerAddress).not.toHaveBeenCalled();
  });

  it('rejects a number another customer already has (any of their numbers)', async () => {
    mocked.findCustomerIdByPhone.mockResolvedValue('someone-else');
    await expect(service().create(input)).rejects.toBeInstanceOf(ConflictException);
    expect(inserted).toHaveLength(0);
  });

  it('keeps the last number', async () => {
    selects = [[{ id: customerId }], [{ id: phoneA }]];
    await expect(service().removePhone(customerId, phoneA)).rejects.toThrow(
      'A customer needs at least one number',
    );
    expect(deleted).toBe(0);
  });

  it('removes a number and promotes another to primary', async () => {
    selects = [[{ id: customerId }], [{ id: phoneA }, { id: phoneB }]];
    await expect(service().removePhone(customerId, phoneB)).resolves.toEqual({ id: phoneB });
    expect(deleted).toBe(1);
    expect(mocked.ensurePrimaryPhone).toHaveBeenCalledWith(db, customerId);
  });

  it('404s for a number of another customer', async () => {
    selects = [[{ id: customerId }], [{ id: phoneA }]];
    await expect(service().removePhone(customerId, phoneB)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects an address that is already saved (spacing/case ignored)', async () => {
    selects = [[{ id: customerId }], [{ id: 'existing' }]];
    await expect(
      service().addAddress(customerId, {
        label: null,
        district: 'Dhaka',
        city: 'Mirpur',
        address: 'house 1 road 2',
        isDefault: false,
      }),
    ).rejects.toThrow('already saved');
  });

  it('blocks every number, skipping ones already blocked', async () => {
    selects = [[{ phone: '01712345678' }]];
    mocked.customerPhoneList.mockResolvedValue(['01712345678', '01812345678']);
    const b = blocklist();
    const create = jest
      .spyOn(b, 'create')
      .mockRejectedValueOnce(new ConflictException('already'))
      .mockResolvedValueOnce({} as never);
    await expect(service(b).block(customerId, 'Fake orders', adminId)).resolves.toEqual({
      id: customerId,
      isBlocked: true,
    });
    expect(create).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenLastCalledWith(
      { type: 'phone', value: '01812345678', reason: 'Fake orders' },
      adminId,
    );
  });

  it('says so when every number is already blocked', async () => {
    selects = [[{ phone: '01712345678' }]];
    mocked.customerPhoneList.mockResolvedValue(['01712345678']);
    const b = blocklist();
    jest.spyOn(b, 'create').mockRejectedValue(new ConflictException('already'));
    await expect(service(b).block(customerId, 'x', adminId)).rejects.toThrow('already blocked');
  });

  it('unblocks every number; 404 when none was blocked', async () => {
    mocked.customerPhoneList.mockResolvedValue(['01712345678', '01812345678']);
    const b = blocklist();
    const removePhone = jest.spyOn(b, 'removePhone').mockResolvedValue(1);
    selects = [[{ phone: '01712345678' }]];
    await expect(service(b).unblock(customerId)).resolves.toEqual({
      id: customerId,
      isBlocked: false,
    });
    expect(removePhone).toHaveBeenCalledTimes(2);
    removePhone.mockResolvedValue(0);
    selects = [[{ phone: '01712345678' }]];
    await expect(service(b).unblock(customerId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('falls back to the legacy phone when no numbers are stored', async () => {
    selects = [[{ phone: '+8801712345678' }]];
    mocked.customerPhoneList.mockResolvedValue([]);
    const b = blocklist();
    const create = jest.spyOn(b, 'create').mockResolvedValue({} as never);
    await service(b).block(customerId, 'Fake', adminId);
    expect(create).toHaveBeenCalledWith(
      { type: 'phone', value: '01712345678', reason: 'Fake' },
      adminId,
    );
  });

  it('refuses to merge a customer into itself', async () => {
    await expect(service().merge(customerId, customerId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('404s when a merge side is missing', async () => {
    selects = [[{ id: customerId }]];
    await expect(service().merge(customerId, phoneA)).rejects.toBeInstanceOf(NotFoundException);
  });
});
