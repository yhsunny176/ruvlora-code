import { describe, expect, it } from 'vitest';
import {
  couponRejectionMessage,
  couponStatus,
  evaluateCoupon,
  type CouponRuleInput,
} from '../src/coupon-rules';
import { AdminCouponCreateSchema, AdminCouponUpdateSchema } from '../src';

const now = new Date('2026-12-01T10:00:00Z');

const base: CouponRuleInput = {
  discountType: 'percentage',
  discountValue: 10,
  minOrderAmount: 0,
  maxDiscountAmount: null,
  usageLimit: null,
  usageCount: 0,
  validFrom: null,
  validUntil: null,
  isActive: true,
};

describe('evaluateCoupon', () => {
  it('applies a percentage discount rounded to whole taka', () => {
    expect(evaluateCoupon(base, 2555, now)).toEqual({ ok: true, discount: 256 });
  });

  it('caps a percentage discount at maxDiscountAmount', () => {
    expect(evaluateCoupon({ ...base, maxDiscountAmount: 150 }, 5000, now)).toEqual({
      ok: true,
      discount: 150,
    });
  });

  it('caps a fixed discount at the subtotal', () => {
    const coupon = { ...base, discountType: 'fixed_amount' as const, discountValue: 800 };
    expect(evaluateCoupon(coupon, 500, now)).toEqual({ ok: true, discount: 500 });
    expect(evaluateCoupon(coupon, 2000, now)).toEqual({ ok: true, discount: 800 });
  });

  it('rejects an inactive coupon', () => {
    expect(evaluateCoupon({ ...base, isActive: false }, 1000, now)).toEqual({
      ok: false,
      reason: 'inactive',
    });
  });

  it('rejects before validFrom and after validUntil', () => {
    expect(
      evaluateCoupon({ ...base, validFrom: new Date('2026-12-02T00:00:00Z') }, 1000, now),
    ).toEqual({ ok: false, reason: 'not_started' });
    expect(
      evaluateCoupon({ ...base, validUntil: new Date('2026-11-30T23:59:59Z') }, 1000, now),
    ).toEqual({ ok: false, reason: 'expired' });
  });

  it('accepts inside the validity window', () => {
    const coupon = {
      ...base,
      validFrom: new Date('2026-11-01T00:00:00Z'),
      validUntil: new Date('2026-12-31T00:00:00Z'),
    };
    expect(evaluateCoupon(coupon, 1000, now).ok).toBe(true);
  });

  it('accepts at the exact first and last instant of the window', () => {
    expect(evaluateCoupon({ ...base, validFrom: now }, 1000, now).ok).toBe(true);
    expect(evaluateCoupon({ ...base, validUntil: now }, 1000, now).ok).toBe(true);
  });

  it('ignores maxDiscountAmount on a fixed coupon', () => {
    const coupon = {
      ...base,
      discountType: 'fixed_amount' as const,
      discountValue: 400,
      maxDiscountAmount: 100,
    };
    expect(evaluateCoupon(coupon, 2000, now)).toEqual({ ok: true, discount: 400 });
  });

  it('rejects when the usage limit is reached', () => {
    expect(evaluateCoupon({ ...base, usageLimit: 5, usageCount: 5 }, 1000, now)).toEqual({
      ok: false,
      reason: 'usage_limit_reached',
    });
    expect(evaluateCoupon({ ...base, usageLimit: 5, usageCount: 4 }, 1000, now).ok).toBe(true);
  });

  it('rejects below the minimum order amount', () => {
    expect(evaluateCoupon({ ...base, minOrderAmount: 1500 }, 1499, now)).toEqual({
      ok: false,
      reason: 'below_min_order',
    });
    expect(evaluateCoupon({ ...base, minOrderAmount: 1500 }, 1500, now).ok).toBe(true);
  });

  it('has a customer-facing message for every reason', () => {
    for (const reason of [
      'inactive',
      'not_started',
      'expired',
      'usage_limit_reached',
      'below_min_order',
    ] as const) {
      expect(couponRejectionMessage(reason, { ...base, minOrderAmount: 1500 })).toMatch(/\w/);
    }
    expect(couponRejectionMessage('below_min_order', { ...base, minOrderAmount: 1500 })).toContain(
      '1,500',
    );
  });
});

describe('couponStatus', () => {
  it('labels inactive, expired, scheduled, used up and active coupons', () => {
    expect(couponStatus({ ...base, isActive: false }, now)).toBe('inactive');
    expect(couponStatus({ ...base, validUntil: new Date('2026-11-01T00:00:00Z') }, now)).toBe(
      'expired',
    );
    expect(couponStatus({ ...base, validFrom: new Date('2027-01-01T00:00:00Z') }, now)).toBe(
      'scheduled',
    );
    expect(couponStatus({ ...base, usageLimit: 2, usageCount: 2 }, now)).toBe('used_up');
    expect(couponStatus(base, now)).toBe('active');
  });
});

describe('AdminCouponCreateSchema', () => {
  it('uppercases the code and fills defaults', () => {
    const parsed = AdminCouponCreateSchema.parse({
      code: ' eid-10 ',
      discountType: 'percentage',
      discountValue: 10,
    });
    expect(parsed).toMatchObject({
      code: 'EID-10',
      minOrderAmount: 0,
      maxDiscountAmount: null,
      usageLimit: null,
      isActive: true,
    });
  });

  it('rejects a percentage above 100, bad characters and a reversed date range', () => {
    const bad = (input: Record<string, unknown>) =>
      AdminCouponCreateSchema.safeParse({
        code: 'EID10',
        discountType: 'percentage',
        discountValue: 10,
        ...input,
      }).success;
    expect(bad({ discountValue: 120 })).toBe(false);
    expect(bad({ discountType: 'fixed_amount', discountValue: 120 })).toBe(true);
    expect(bad({ code: 'EID 10' })).toBe(false);
    expect(
      bad({ validFrom: '2026-12-10T00:00:00+06:00', validUntil: '2026-12-01T00:00:00+06:00' }),
    ).toBe(false);
  });

  it('refuses an empty update', () => {
    expect(AdminCouponUpdateSchema.safeParse({}).success).toBe(false);
    expect(AdminCouponUpdateSchema.safeParse({ isActive: false }).success).toBe(true);
  });
});
