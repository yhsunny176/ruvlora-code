import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CUSTOMER_ADDRESSES_MAX } from '@ruvlora/shared';
import { db } from '../src/database';
import { CustomerAddressesService } from '../src/modules/orders/customer-addresses.service';

const profileId = '123e4567-e89b-12d3-a456-426614174060';
const idA = '123e4567-e89b-12d3-a456-426614174061';
const idB = '123e4567-e89b-12d3-a456-426614174062';

/** Drizzle-like chain: builder methods return itself; awaiting yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['from', 'where', 'orderBy', 'for', 'set', 'values']) c[m] = () => c;
  c.returning = () => Promise.resolve(result);
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

const row = (id: string, address: string, isDefault: boolean, createdAt: string) => ({
  id,
  profileId,
  label: null,
  district: 'Dhaka',
  city: 'Dhanmondi',
  address,
  isDefault,
  createdAt: new Date(createdAt),
  updatedAt: new Date(createdAt),
});

const input = {
  label: null,
  district: 'Dhaka',
  city: 'Mirpur',
  address: 'House 1, Road 2, Block C',
};

describe('CustomerAddressesService', () => {
  /** Saved rows of the account, returned by the second select (after the account lock). */
  let saved: ReturnType<typeof row>[];
  let inserted: Record<string, unknown>[];
  let updates: Record<string, unknown>[];
  let deletes: number;

  beforeEach(() => {
    saved = [];
    inserted = [];
    updates = [];
    deletes = 0;
    let selectCalls = 0;
    jest
      .spyOn(db, 'transaction')
      .mockImplementation((cb: never) => (cb as (tx: typeof db) => unknown)(db) as never);
    jest.spyOn(db, 'select').mockImplementation(() => {
      selectCalls += 1;
      // Odd calls lock the account row, even calls load its addresses.
      return chain(selectCalls % 2 === 1 ? [{ id: profileId }] : saved) as never;
    });
    jest.spyOn(db, 'insert').mockImplementation(
      () =>
        ({
          values: (v: Record<string, unknown>) => {
            inserted.push(v);
            return chain([{ ...row(idB, String(v.address), Boolean(v.isDefault), '2026-12-10') }]);
          },
        }) as never,
    );
    jest.spyOn(db, 'update').mockImplementation(() => {
      const c = chain([row(idA, input.address, false, '2026-12-01')]);
      c.set = (v: Record<string, unknown>) => {
        updates.push(v);
        return c;
      };
      return c as never;
    });
    jest.spyOn(db, 'delete').mockImplementation(() => {
      deletes += 1;
      return chain([]) as never;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  const service = () => new CustomerAddressesService();

  it('makes the first address the default', async () => {
    await expect(service().create(profileId, input)).resolves.toMatchObject({ isDefault: true });
    expect(inserted[0]).toMatchObject({ profileId, isDefault: true });
  });

  it('adds later addresses as non-default', async () => {
    saved = [row(idA, 'House 9, Road 9, Block Z', true, '2026-12-01')];
    await service().create(profileId, input);
    expect(inserted[0]).toMatchObject({ isDefault: false });
  });

  it('rejects an address already saved (case/spacing ignored)', async () => {
    saved = [{ ...row(idA, 'house 1 road 2 block c', true, '2026-12-01'), city: 'MIRPUR' }];
    await expect(service().create(profileId, input)).rejects.toBeInstanceOf(ConflictException);
    expect(inserted).toHaveLength(0);
  });

  it(`stops at ${CUSTOMER_ADDRESSES_MAX} addresses`, async () => {
    saved = Array.from({ length: CUSTOMER_ADDRESSES_MAX }, (_, i) =>
      row(`${i}`, `House ${i}, Road 1, Block A`, i === 0, '2026-12-01'),
    );
    await expect(service().create(profileId, input)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('404s when editing or deleting an address of another account', async () => {
    saved = [row(idA, 'House 9, Road 9, Block Z', true, '2026-12-01')];
    await expect(service().update(profileId, idB, input)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service().remove(profileId, idB)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service().setDefault(profileId, idB)).rejects.toBeInstanceOf(NotFoundException);
    expect(deletes).toBe(0);
    expect(updates).toHaveLength(0);
  });

  it('lets an edit keep its own address unchanged', async () => {
    saved = [row(idA, input.address, true, '2026-12-01')];
    await expect(
      service().update(profileId, idA, { ...input, city: 'Dhanmondi', label: 'Home' }),
    ).resolves.toBeDefined();
    expect(updates[0]).toMatchObject({ label: 'Home' });
  });

  it('hands the default to the newest remaining address when the default is deleted', async () => {
    saved = [
      row(idA, 'House 9, Road 9, Block Z', true, '2026-12-01'),
      row(idB, 'House 8, Road 8, Block Y', false, '2026-12-05'),
    ];
    await service().remove(profileId, idA);
    expect(deletes).toBe(1);
    expect(updates).toEqual([{ isDefault: true }]);
  });

  it('remembers a new order address but skips a saved one', async () => {
    saved = [row(idA, 'House 9, Road 9, Block Z', true, '2026-12-01')];
    await service().rememberFromOrder(profileId, input);
    expect(inserted[0]).toMatchObject({ address: input.address, isDefault: false });

    inserted = [];
    await service().rememberFromOrder(profileId, {
      ...input,
      district: 'Dhaka',
      city: 'Dhanmondi',
      address: 'house 9 road 9 block z',
    });
    expect(inserted).toHaveLength(0);
  });
});
