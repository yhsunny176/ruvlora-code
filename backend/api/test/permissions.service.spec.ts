import { defaultPermissions, OWNER_ONLY_PERMISSIONS } from '@ruvlora/shared';
import { PermissionsService } from '../src/modules/permissions/permissions.service';
import { db } from '../src/database';

jest.mock('../src/database', () => ({ db: { select: jest.fn(), transaction: jest.fn() } }));

const PERSON = '11111111-1111-4111-8111-111111111111';

// Every db.select() chain resolves .limit() with the queued rows (last one repeats).
const queueSelects = (...results: unknown[][]) => {
  const limit = jest.fn();
  results.forEach((rows) => limit.mockResolvedValueOnce(rows));
  limit.mockResolvedValue(results[results.length - 1]);
  const chain = { from: () => chain, where: () => chain, limit, orderBy: jest.fn() };
  (db.select as jest.Mock).mockReturnValue(chain);
  return limit;
};
const row = (value: unknown) => [{ value }];

describe('PermissionsService', () => {
  afterEach(() => jest.clearAllMocks());

  it('uses role defaults when no settings row exists', async () => {
    queueSelects([]);
    const keys = await new PermissionsService().forAdmin({ id: PERSON, role: 'staff' });
    expect(keys.sort()).toEqual(defaultPermissions('staff').sort());
  });

  it('gives the owner every key, including owner-only ones, without reading settings', async () => {
    queueSelects(row({ manager: [], staff: [], people: {} }));
    const keys = await new PermissionsService().forAdmin({ id: PERSON, role: 'owner' });
    expect(keys).toEqual(expect.arrayContaining([...OWNER_ONLY_PERMISSIONS]));
    expect(keys.length).toBe(defaultPermissions('owner').length);
  });

  it('applies the saved role list and the person allow/deny', async () => {
    queueSelects(
      row({
        manager: [],
        staff: ['orders.view'],
        people: { [PERSON]: { allow: ['customers.view'], deny: ['orders.view'] } },
      }),
    );
    const service = new PermissionsService();
    expect(await service.forAdmin({ id: PERSON, role: 'staff' })).toEqual(['customers.view']);
    expect(await service.forAdmin({ id: 'someone-else', role: 'staff' })).toEqual(['orders.view']);
    expect(await service.forAdmin({ id: PERSON, role: 'manager' })).toEqual(['customers.view']);
  });

  it('drops unknown and owner-only keys instead of granting them', async () => {
    const ownerOnly = OWNER_ONLY_PERMISSIONS[0];
    queueSelects(
      row({
        manager: [],
        staff: ['orders.view', 'nope.unknown', ownerOnly, 42],
        people: { [PERSON]: { allow: [ownerOnly, 'x.y'], deny: [] }, 'not-a-uuid': 'junk' },
      }),
    );
    const keys = await new PermissionsService().forAdmin({ id: PERSON, role: 'staff' });
    expect(keys).toEqual(['orders.view']);
  });

  it.each([['a string'], [null], [{ staff: 'orders.view' }], [[1, 2]]])(
    'falls back to defaults when the stored value is corrupt (%p)',
    async (value) => {
      queueSelects(row(value));
      const keys = await new PermissionsService().forAdmin({ id: PERSON, role: 'staff' });
      expect(keys.sort()).toEqual(defaultPermissions('staff').sort());
    },
  );

  it('caches the settings for 30 s and refetches after invalidate()', async () => {
    jest.useFakeTimers();
    try {
      const limit = queueSelects(
        row({ manager: [], staff: ['orders.view'], people: {} }),
        row({ manager: [], staff: [], people: {} }),
      );
      const service = new PermissionsService();
      const staff = { id: PERSON, role: 'staff' as const };

      expect(await service.forAdmin(staff)).toEqual(['orders.view']);
      expect(await service.forAdmin(staff)).toEqual(['orders.view']);
      expect(limit).toHaveBeenCalledTimes(1);

      service.invalidate();
      expect(await service.forAdmin(staff)).toEqual([]);
      expect(limit).toHaveBeenCalledTimes(2);

      jest.advanceTimersByTime(30_001);
      await service.forAdmin(staff);
      expect(limit).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('page data hides exceptions of people who are no longer managers or staff', async () => {
    const GONE = '22222222-2222-4222-8222-222222222222';
    const exception = { allow: ['customers.view'], deny: [] };
    const chain = { from: () => chain, where: () => chain, limit: jest.fn(), orderBy: jest.fn() };
    chain.limit.mockResolvedValue(
      row({ manager: [], staff: [], people: { [PERSON]: exception, [GONE]: exception } }),
    );
    const admins = [{ id: PERSON, fullName: 'Rina', role: 'staff' }];
    chain.orderBy.mockResolvedValue(admins);
    (db.select as jest.Mock).mockReturnValue(chain);

    const view = await new PermissionsService().adminView();
    expect(view.people).toEqual({ [PERSON]: exception });
    expect(view.admins).toEqual(admins);
  });

  it('drops products.publish from a stored staff list without resetting the row', async () => {
    queueSelects(row({ manager: [], staff: ['orders.view', 'products.publish'], people: {} }));
    const keys = await new PermissionsService().forAdmin({ id: PERSON, role: 'staff' });
    expect(keys).toEqual(['orders.view']);
  });

  it.each([
    ['staff', 400],
    ['manager', 200],
  ])('save: products.publish as a person allow for %s', async (role, expected) => {
    const insert = jest.fn(() => {
      throw new Error('stop after the check'); // reaching the write means the check passed
    });
    const tx = {
      select: () => ({
        from: () => ({
          where: () =>
            Object.assign(Promise.resolve([{ id: PERSON, role }]), { for: async () => [] }),
        }),
      }),
      insert,
    };
    (db.transaction as jest.Mock).mockImplementation((cb: (t: unknown) => unknown) => cb(tx));
    const input = {
      manager: [],
      staff: [],
      people: { [PERSON]: { allow: ['products.publish' as const], deny: [] } },
    };
    const err = await new PermissionsService()
      .save(input, { id: 'owner-1', ipAddress: null })
      .catch((e: unknown) => e);
    if (expected === 400) {
      expect(err).toMatchObject({ status: 400 });
      expect(insert).not.toHaveBeenCalled();
    } else {
      expect(insert).toHaveBeenCalled();
    }
  });
});
