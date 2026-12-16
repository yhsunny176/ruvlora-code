import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CouponsService, toAdminCoupon } from '../src/modules/coupons/coupons.service';
import { db } from '../src/database';
import { coupons, orders, productVariants } from '../src/database/schema';

const id = '123e4567-e89b-12d3-a456-426614174005';
const now = new Date('2026-12-01T10:00:00Z');

type Row = typeof coupons.$inferSelect;

const row = (overrides: Partial<Row> = {}): Row => ({
  id,
  code: 'EID10',
  discountType: 'percentage',
  discountValue: '10.00',
  minOrderAmount: '1000.00',
  maxDiscountAmount: '300.00',
  usageLimit: 50,
  usageCount: 3,
  validFrom: new Date('2026-11-01T00:00:00Z'),
  validUntil: new Date('2026-12-31T00:00:00Z'),
  isActive: true,
  createdAt: new Date('2026-11-01T00:00:00Z'),
  ...overrides,
});

/** Drizzle-like chain: builder methods return itself; awaiting yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['where', 'limit', 'orderBy', 'for', 'innerJoin']) c[m] = () => c;
  c.returning = () => Promise.resolve(result);
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

const uniqueViolation = Object.assign(new Error('duplicate key'), { code: '23505' });

describe('toAdminCoupon', () => {
  it('maps numbers, ISO dates and the status label', () => {
    expect(toAdminCoupon(row(), now)).toEqual({
      id,
      code: 'EID10',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 1000,
      maxDiscountAmount: 300,
      usageLimit: 50,
      usageCount: 3,
      validFrom: '2026-11-01T00:00:00.000Z',
      validUntil: '2026-12-31T00:00:00.000Z',
      isActive: true,
      status: 'active',
      createdAt: '2026-11-01T00:00:00.000Z',
    });
    expect(toAdminCoupon(row({ validUntil: new Date('2026-11-30T00:00:00Z') }), now).status).toBe(
      'expired',
    );
  });
});

describe('CouponsService', () => {
  let selectRows: Map<unknown, unknown[]>;
  let inserted: Record<string, unknown>[];
  let updated: Record<string, unknown>[];
  let deleted: number;
  let insertError: unknown;

  beforeEach(() => {
    selectRows = new Map<unknown, unknown[]>([
      [coupons, [row()]],
      [orders, [{ count: 0 }]],
    ]);
    inserted = [];
    updated = [];
    deleted = 0;
    insertError = null;

    jest.spyOn(db, 'select').mockImplementation(
      () =>
        ({
          from: (table: unknown) => chain(selectRows.get(table) ?? []),
        }) as never,
    );
    jest.spyOn(db, 'insert').mockImplementation(
      () =>
        ({
          values: (values: Record<string, unknown>) => {
            inserted.push(values);
            if (insertError) return { returning: () => Promise.reject(insertError) };
            return chain([row({ ...(values as Partial<Row>) })]);
          },
        }) as never,
    );
    jest.spyOn(db, 'update').mockImplementation(
      () =>
        ({
          set: (values: Record<string, unknown>) => {
            updated.push(values);
            if (insertError)
              return { where: () => ({ returning: () => Promise.reject(insertError) }) };
            return chain([row({ ...(values as Partial<Row>) })]);
          },
        }) as never,
    );
    jest.spyOn(db, 'delete').mockImplementation(
      () =>
        ({
          where: () => {
            deleted += 1;
            return chain([{ id }]);
          },
        }) as never,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  const service = () => new CouponsService();

  it('lists coupons as admin rows', async () => {
    const list = await service().list();
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ code: 'EID10', discountValue: 10 });
  });

  it('creates a coupon with money stored as fixed decimals', async () => {
    await service().create({
      code: 'NEW20',
      discountType: 'fixed_amount',
      discountValue: 200,
      minOrderAmount: 1500,
      maxDiscountAmount: null,
      usageLimit: null,
      validFrom: null,
      validUntil: null,
      isActive: true,
    });
    expect(inserted[0]).toMatchObject({
      code: 'NEW20',
      discountType: 'fixed_amount',
      discountValue: '200.00',
      minOrderAmount: '1500.00',
      maxDiscountAmount: null,
    });
  });

  it('turns a duplicate code into a 409', async () => {
    insertError = uniqueViolation;
    await expect(
      service().create({
        code: 'EID10',
        discountType: 'percentage',
        discountValue: 10,
        minOrderAmount: 0,
        maxDiscountAmount: null,
        usageLimit: null,
        validFrom: null,
        validUntil: null,
        isActive: true,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('checks an update against the stored coupon (percentage over 100)', async () => {
    await expect(service().update(id, { discountValue: 150 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(updated).toHaveLength(0);
  });

  it('checks an update against the stored dates', async () => {
    await expect(
      service().update(id, { validUntil: '2026-10-01T00:00:00+06:00' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a usage limit below what was already used', async () => {
    await expect(service().update(id, { usageLimit: 2 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('updates only the given fields', async () => {
    await service().update(id, { code: 'EID15', discountValue: 15 });
    expect(updated[0]).toEqual({ code: 'EID15', discountValue: '15.00' });
  });

  it('stores a cap and dates on create as money and Date values', async () => {
    await service().create({
      code: 'CAP30',
      discountType: 'percentage',
      discountValue: 30,
      minOrderAmount: 0,
      maxDiscountAmount: 300,
      usageLimit: 10,
      validFrom: '2026-12-01T00:00:00+06:00',
      validUntil: '2026-12-31T23:59:00+06:00',
      isActive: false,
    });
    expect(inserted[0]).toMatchObject({
      maxDiscountAmount: '300.00',
      usageLimit: 10,
      validFrom: new Date('2026-12-01T00:00:00+06:00'),
      validUntil: new Date('2026-12-31T23:59:00+06:00'),
      isActive: false,
    });
  });

  it('writes every other field an update sends, clearing cap and dates to null', async () => {
    // usageLimit equal to the 3 uses already made is allowed.
    await service().update(id, {
      discountType: 'fixed_amount',
      minOrderAmount: 500,
      maxDiscountAmount: null,
      usageLimit: 3,
      validFrom: null,
      validUntil: null,
      isActive: false,
    });
    expect(updated[0]).toEqual({
      discountType: 'fixed_amount',
      minOrderAmount: '500.00',
      maxDiscountAmount: null,
      usageLimit: 3,
      validFrom: null,
      validUntil: null,
      isActive: false,
    });
  });

  it('writes a new cap and dates as money and Date values', async () => {
    await service().update(id, {
      maxDiscountAmount: 250,
      validFrom: '2026-11-15T00:00:00+06:00',
      validUntil: '2027-01-15T00:00:00+06:00',
      usageLimit: null,
    });
    expect(updated[0]).toEqual({
      maxDiscountAmount: '250.00',
      validFrom: new Date('2026-11-15T00:00:00+06:00'),
      validUntil: new Date('2027-01-15T00:00:00+06:00'),
      usageLimit: null,
    });
  });

  it('404s when the coupon is deleted between the read and the update', async () => {
    jest.spyOn(db, 'update').mockImplementation(() => ({ set: () => chain([]) }) as never);
    await expect(service().update(id, { isActive: false })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('404s when toggling an unknown coupon', async () => {
    jest.spyOn(db, 'update').mockImplementation(() => ({ set: () => chain([]) }) as never);
    await expect(service().setActive(id, true)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('passes a database error that is not a duplicate code through unchanged', async () => {
    const down = new Error('connection terminated');
    insertError = down;
    await expect(service().update(id, { code: 'EID20' })).rejects.toBe(down);
  });

  it('toggles active', async () => {
    const result = await service().setActive(id, false);
    expect(updated[0]).toEqual({ isActive: false });
    expect(result.status).toBe('inactive');
  });

  it('404s on an unknown coupon', async () => {
    selectRows.set(coupons, []);
    await expect(service().update(id, { isActive: false })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service().remove(id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses to delete a used coupon', async () => {
    await expect(service().remove(id)).rejects.toThrow(/deactivate/i);
    expect(deleted).toBe(0);
  });

  it('refuses to delete a coupon an order still points to', async () => {
    selectRows.set(coupons, [row({ usageCount: 0 })]);
    selectRows.set(orders, [{ count: 1 }]);
    await expect(service().remove(id)).rejects.toBeInstanceOf(ConflictException);
    expect(deleted).toBe(0);
  });

  it('deletes an unused coupon', async () => {
    selectRows.set(coupons, [row({ usageCount: 0 })]);
    await expect(service().remove(id)).resolves.toEqual({ id });
    expect(deleted).toBe(1);
  });
});

describe('CouponsService.preview', () => {
  const variantA = '123e4567-e89b-12d3-a456-4266141740a1';
  const variantB = '123e4567-e89b-12d3-a456-4266141740b2';
  let couponRows: unknown[];
  let variantRows: unknown[];

  beforeEach(() => {
    couponRows = [row({ maxDiscountAmount: null, minOrderAmount: '0.00' })];
    variantRows = [
      { id: variantA, price: '2500.00', discountType: 'percentage', discountValue: '10' },
      { id: variantB, price: '1000.00', discountType: null, discountValue: null },
    ];
    jest.spyOn(db, 'select').mockImplementation(
      () =>
        ({
          from: (table: unknown) =>
            chain(table === coupons ? couponRows : table === productVariants ? variantRows : []),
        }) as never,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('prices the bag from the database and returns the discount', async () => {
    // 2 x (2500 - 10%) + 1 x 1000 = 5500; 10% = 550
    await expect(
      new CouponsService().preview({
        code: 'EID10',
        items: [
          { variantId: variantA, quantity: 2 },
          { variantId: variantB, quantity: 1 },
        ],
      }),
    ).resolves.toEqual({ code: 'EID10', subtotal: 5500, discount: 550 });
  });

  it('gives the same reasons as checkout', async () => {
    couponRows = [row({ minOrderAmount: '9000.00' })];
    await expect(
      new CouponsService().preview({
        code: 'EID10',
        items: [{ variantId: variantB, quantity: 1 }],
      }),
    ).rejects.toThrow(/at least ৳9,000/);

    couponRows = [];
    await expect(
      new CouponsService().preview({ code: 'NOPE', items: [{ variantId: variantB, quantity: 1 }] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses when a bag item is no longer available', async () => {
    await expect(
      new CouponsService().preview({
        code: 'EID10',
        items: [{ variantId: '123e4567-e89b-12d3-a456-4266141740c3', quantity: 1 }],
      }),
    ).rejects.toThrow(/no longer available/);
  });
});
