import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ReviewSubmitSchema } from '@ruvlora/shared';
import { db } from '../src/database';
import { ROLES_KEY } from '../src/modules/auth/roles.decorator';
import {
  ReviewsAdminController,
  ReviewsPublicController,
} from '../src/modules/reviews/reviews.controller';
import {
  ReviewsService,
  firstName,
  hasDeliveredPurchase,
  toPublicReview,
} from '../src/modules/reviews/reviews.service';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';

const productId = '123e4567-e89b-12d3-a456-426614174020';
const customerId = '123e4567-e89b-12d3-a456-426614174021';
const adminId = '123e4567-e89b-12d3-a456-426614174022';
const reviewId = '123e4567-e89b-12d3-a456-426614174023';
const createdAt = new Date('2026-12-09T04:00:00Z');

const reviewRow = (overrides: Record<string, unknown> = {}) => ({
  id: reviewId,
  productId,
  customerName: 'Rahim Uddin',
  customerPhone: '01712345678',
  customerId: null,
  city: 'Dhaka',
  rating: 5,
  comment: 'Lasts all day',
  isVerifiedPurchase: false,
  status: 'pending',
  source: 'customer',
  createdBy: null,
  createdAt,
  ...overrides,
});

/** Drizzle-like chain: builder methods return itself; awaiting yields `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['from', 'innerJoin', 'leftJoin', 'where', 'limit', 'offset', 'orderBy', 'set']) {
    c[m] = () => c;
  }
  c.returning = () => Promise.resolve(result);
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

describe('review mappers', () => {
  it('shows first name only on the storefront', () => {
    expect(firstName('  Rahim  Uddin ')).toBe('Rahim');
    expect(toPublicReview(reviewRow() as never)).toEqual({
      id: reviewId,
      name: 'Rahim',
      city: 'Dhaka',
      rating: 5,
      comment: 'Lasts all day',
      verifiedPurchase: false,
      createdAt: '2026-12-09T04:00:00.000Z',
    });
  });
});

describe('ReviewsService', () => {
  /** Results handed out to each `select()` in call order. */
  let selects: unknown[][];
  let inserted: { values: Record<string, unknown> }[];
  let updated: Record<string, unknown>[];
  let deleted: unknown[];
  let turnstileOk: boolean;
  let service: ReviewsService;

  beforeEach(() => {
    selects = [];
    inserted = [];
    updated = [];
    deleted = [reviewRow()];
    turnstileOk = true;
    jest.spyOn(db, 'select').mockImplementation(() => chain(selects.shift() ?? []) as never);
    jest.spyOn(db, 'insert').mockImplementation(
      () =>
        ({
          values: (values: Record<string, unknown>) => {
            inserted.push({ values });
            return chain([{ id: reviewId }]);
          },
        }) as never,
    );
    jest.spyOn(db, 'update').mockImplementation(
      () =>
        ({
          set: (values: Record<string, unknown>) => {
            updated.push(values);
            return chain([]);
          },
        }) as never,
    );
    jest.spyOn(db, 'delete').mockImplementation(() => chain(deleted) as never);
    jest
      .spyOn(db, 'transaction')
      .mockImplementation(((fn: (tx: typeof db) => unknown) => fn(db)) as never);
    const antiFraud = {
      verifyTurnstileToken: jest.fn(async () => turnstileOk),
    } as unknown as AntiFraudService;
    service = new ReviewsService(antiFraud);
  });

  afterEach(() => jest.restoreAllMocks());

  const submission = (extra: Record<string, unknown> = {}) =>
    ReviewSubmitSchema.parse({
      name: 'Rahim Uddin',
      city: 'Dhaka',
      rating: 5,
      comment: 'Lasts all day',
      turnstileToken: 'x'.repeat(24),
      ...extra,
    });

  describe('submit', () => {
    it('rejects a failed Turnstile with 403 and saves nothing', async () => {
      turnstileOk = false;
      await expect(service.submit('oud', submission(), '1.1.1.1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(inserted).toHaveLength(0);
    });

    it('404s on an unknown or hidden product', async () => {
      selects = [[]];
      await expect(service.submit('nope', submission(), '1.1.1.1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('saves as pending and computes verified from a delivered order', async () => {
      // product, customer phone lookup, delivered-order hit
      selects = [[{ id: productId }], [{ customerId }], [{ id: 'order' }]];
      const body = { ...submission({ phone: '+8801712345678' }), verifiedPurchase: false };
      await expect(service.submit('oud', body, '1.1.1.1')).resolves.toEqual({
        status: 'pending',
      });
      expect(inserted[0]?.values).toMatchObject({
        productId,
        customerId,
        customerPhone: '01712345678',
        status: 'pending',
        source: 'customer',
        isVerifiedPurchase: true,
      });
    });

    it('never marks verified without a phone, whatever the client sends', async () => {
      selects = [[{ id: productId }]];
      const body = { ...submission(), isVerifiedPurchase: true } as never;
      await service.submit('oud', body, '1.1.1.1');
      expect(inserted[0]?.values).toMatchObject({ isVerifiedPurchase: false, customerId: null });
      expect(db.select).toHaveBeenCalledTimes(1);
    });
  });

  describe('listPublic', () => {
    it('returns approved reviews with the average', async () => {
      selects = [[{ id: productId }], [{ total: 3, average: '4.7' }], [reviewRow()]];
      const res = await service.listPublic('oud', { page: 1, limit: 10 });
      expect(res).toMatchObject({ total: 3, average: 4.7, page: 1, limit: 10 });
      expect(res.items[0]?.name).toBe('Rahim');
    });

    it('gives a null average when nothing is approved', async () => {
      selects = [[{ id: productId }], [{ total: 0, average: null }], []];
      await expect(service.listPublic('oud', { page: 1, limit: 10 })).resolves.toMatchObject({
        total: 0,
        average: null,
        items: [],
      });
    });
  });

  describe('listFeatured', () => {
    const otherId = '123e4567-e89b-12d3-a456-426614174024';

    it('returns nothing and skips the review query when none are picked', async () => {
      selects = [[]];
      await expect(service.listFeatured()).resolves.toEqual([]);
      expect(db.select).toHaveBeenCalledTimes(1);
    });

    it("keeps the admin's order and drops picks that are no longer approved", async () => {
      const gone = '123e4567-e89b-12d3-a456-426614174025';
      selects = [
        [{ value: { reviewIds: [otherId, gone, reviewId] } }],
        [reviewRow({ status: 'approved' }), reviewRow({ id: otherId, status: 'approved' })],
      ];
      const res = await service.listFeatured();
      expect(res.map((r) => r.id)).toEqual([otherId, reviewId]);
    });

    it('ignores a stored value that no longer parses', async () => {
      selects = [[{ value: { reviewIds: ['not-a-uuid'] } }]];
      await expect(service.listFeatured()).resolves.toEqual([]);
    });
  });

  describe('createManual', () => {
    const input = { productId, customerId, city: 'Sylhet', rating: 4, comment: 'Told us by phone' };

    it('400s without a real customer', async () => {
      selects = [[]];
      await expect(service.createManual(input, { id: adminId }, '2.2.2.2')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(inserted).toHaveLength(0);
    });

    it('400s when the customer has never ordered', async () => {
      selects = [[{ id: customerId, fullName: 'Karim', phone: '01812345678' }], []];
      await expect(service.createManual(input, { id: adminId }, '2.2.2.2')).rejects.toThrow(
        'This customer has no orders',
      );
      expect(inserted).toHaveLength(0);
    });

    it('400s on an unknown product', async () => {
      selects = [[{ id: customerId, fullName: 'Karim', phone: '01812345678' }], [{ id: 'o1' }], []];
      await expect(service.createManual(input, { id: adminId }, '2.2.2.2')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('stores an approved admin review with the author and an audit log', async () => {
      selects = [
        [{ id: customerId, fullName: 'Karim Ahmed', phone: '01812345678' }],
        [{ id: 'o1' }],
        [{ id: productId }],
        [{ phone: '01812345678' }],
        [],
      ];
      await expect(service.createManual(input, { id: adminId }, '2.2.2.2')).resolves.toEqual({
        id: reviewId,
      });
      expect(inserted[0]?.values).toMatchObject({
        customerId,
        customerName: 'Karim Ahmed',
        status: 'approved',
        source: 'admin',
        createdBy: adminId,
        isVerifiedPurchase: false,
      });
      expect(inserted[1]?.values).toMatchObject({
        adminId,
        action: 'review.create',
        entity: 'reviews',
        entityId: reviewId,
      });
    });
  });

  describe('moderation', () => {
    it('logs approve with before/after', async () => {
      selects = [[{ status: 'pending' }]];
      await service.setStatus(reviewId, 'approved', { id: adminId }, '2.2.2.2');
      expect(updated[0]).toEqual({ status: 'approved' });
      expect(inserted[0]?.values).toMatchObject({
        action: 'review.approve',
        diffJson: { before: 'pending', after: 'approved' },
      });
    });

    it('asks the storefront to refresh its reviews after a change', async () => {
      const fetchMock = jest.fn().mockResolvedValue({ ok: true });
      const realFetch = global.fetch;
      global.fetch = fetchMock as never;
      process.env.REVALIDATE_SECRET = 'x'.repeat(24);
      try {
        selects = [[{ status: 'pending' }]];
        await service.setStatus(reviewId, 'approved', { id: adminId }, '2.2.2.2');
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringContaining('/api/revalidate?tag=reviews'),
          expect.objectContaining({ method: 'POST' }),
        );
      } finally {
        global.fetch = realFetch;
        delete process.env.REVALIDATE_SECRET;
      }
    });

    it('404s on a missing review', async () => {
      selects = [[]];
      await expect(
        service.setStatus(reviewId, 'rejected', { id: adminId }, '2.2.2.2'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(inserted).toHaveLength(0);
    });

    it('logs delete and 404s when already gone', async () => {
      await service.remove(reviewId, { id: adminId }, '2.2.2.2');
      expect(inserted[0]?.values).toMatchObject({ action: 'review.delete', entityId: reviewId });
      deleted = [];
      await expect(service.remove(reviewId, { id: adminId }, '2.2.2.2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  it('hasDeliveredPurchase is false without any buyer info and runs no query', async () => {
    await expect(
      hasDeliveredPurchase(db, productId, { customerId: null, phones: [] }),
    ).resolves.toBe(false);
    expect(db.select).not.toHaveBeenCalled();
  });
});

describe('ReviewsPublicController', () => {
  it('throttles the form to 5 per hour per IP', () => {
    const handler = ReviewsPublicController.prototype.submit;
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', handler)).toBe(5);
    expect(Reflect.getMetadata('THROTTLER:TTLdefault', handler)).toBe(3_600_000);
  });
});

describe('ReviewsAdminController', () => {
  it('is for owners and managers only', () => {
    expect(Reflect.getMetadata(ROLES_KEY, ReviewsAdminController)).toEqual(['owner', 'manager']);
  });
});
