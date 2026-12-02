import { describe, expect, it } from 'vitest';
import type { AdminCoupon } from '@ruvlora/shared';
import {
  COUPON_STATUS_LABELS,
  couponFormToInput,
  couponStats,
  couponToForm,
  dhakaDayEnd,
  dhakaDayStart,
  emptyCouponForm,
  filterCoupons,
  formatCouponValue,
  formatCouponValidity,
  isoToDhakaDate,
} from '@/lib/admin-coupons-client';

const coupon = (overrides: Partial<AdminCoupon> = {}): AdminCoupon => ({
  id: '123e4567-e89b-12d3-a456-426614174005',
  code: 'EID10',
  discountType: 'percentage',
  discountValue: 10,
  minOrderAmount: 1000,
  maxDiscountAmount: 300,
  usageLimit: 50,
  usageCount: 3,
  validFrom: '2026-11-30T18:00:00.000Z',
  validUntil: '2026-12-31T17:59:59.000Z',
  isActive: true,
  status: 'active',
  createdAt: '2026-11-01T00:00:00.000Z',
  ...overrides,
});

describe('coupon formatting', () => {
  it('formats percentage (with cap) and fixed values', () => {
    expect(formatCouponValue(coupon())).toBe('10% (max ৳300)');
    expect(formatCouponValue(coupon({ maxDiscountAmount: null }))).toBe('10%');
    expect(formatCouponValue(coupon({ discountType: 'fixed_amount', discountValue: 250 }))).toBe(
      '৳250',
    );
  });

  it('shows the validity window as Dhaka dates', () => {
    expect(formatCouponValidity(coupon())).toBe('01/12/26 – 31/12/26');
    expect(formatCouponValidity(coupon({ validFrom: null }))).toBe('Until 31/12/26');
    expect(formatCouponValidity(coupon({ validUntil: null }))).toBe('From 01/12/26');
    expect(formatCouponValidity(coupon({ validFrom: null, validUntil: null }))).toBe('No end date');
  });

  it('has a label for every status', () => {
    expect(Object.keys(COUPON_STATUS_LABELS).sort()).toEqual(
      ['active', 'expired', 'inactive', 'scheduled', 'used_up'].sort(),
    );
  });
});

describe('Dhaka day boundaries', () => {
  it('maps a date to the start and end of that day in Bangladesh', () => {
    expect(dhakaDayStart('2026-12-01')).toBe('2026-12-01T00:00:00+06:00');
    expect(dhakaDayEnd('2026-12-31')).toBe('2026-12-31T23:59:59+06:00');
    expect(isoToDhakaDate('2026-11-30T18:00:00.000Z')).toBe('2026-12-01');
    expect(isoToDhakaDate(null)).toBe('');
  });
});

describe('filterCoupons and couponStats', () => {
  const items = [
    coupon({ id: '1', code: 'EID10' }),
    coupon({ id: '2', code: 'WINTER', status: 'expired' }),
    coupon({ id: '3', code: 'NEWYEAR', status: 'scheduled' }),
    coupon({ id: '4', code: 'OLD', status: 'inactive', isActive: false }),
    coupon({ id: '5', code: 'FLASH', status: 'used_up' }),
  ];

  it('filters by tab and by code search (case-insensitive)', () => {
    expect(filterCoupons(items, '', 'all')).toHaveLength(5);
    expect(filterCoupons(items, '', 'active').map((c) => c.code)).toEqual(['EID10']);
    expect(filterCoupons(items, '', 'ended').map((c) => c.code)).toEqual(['WINTER', 'FLASH']);
    expect(filterCoupons(items, '', 'inactive').map((c) => c.code)).toEqual(['OLD']);
    expect(filterCoupons(items, 'yea', 'all').map((c) => c.code)).toEqual(['NEWYEAR']);
  });

  it('counts total, active, scheduled and ended coupons', () => {
    expect(couponStats(items)).toEqual({ total: 5, active: 1, scheduled: 1, ended: 2 });
  });
});

describe('coupon form', () => {
  it('turns a filled form into the API input', () => {
    const result = couponFormToInput({
      ...emptyCouponForm(),
      code: ' eid10 ',
      discountType: 'percentage',
      discountValue: '10',
      minOrderAmount: '1000',
      maxDiscountAmount: '300',
      usageLimit: '50',
      validFrom: '2026-12-01',
      validUntil: '2026-12-31',
    });
    expect(result).toEqual({
      ok: true,
      input: {
        code: 'EID10',
        discountType: 'percentage',
        discountValue: 10,
        minOrderAmount: 1000,
        maxDiscountAmount: 300,
        usageLimit: 50,
        validFrom: '2026-12-01T00:00:00+06:00',
        validUntil: '2026-12-31T23:59:59+06:00',
        isActive: true,
      },
    });
  });

  it('treats blank optional fields as none and drops the cap for fixed coupons', () => {
    const result = couponFormToInput({
      ...emptyCouponForm(),
      code: 'SAVE200',
      discountType: 'fixed_amount',
      discountValue: '200',
      maxDiscountAmount: '500',
    });
    expect(result).toMatchObject({
      ok: true,
      input: {
        minOrderAmount: 0,
        maxDiscountAmount: null,
        usageLimit: null,
        validFrom: null,
        validUntil: null,
      },
    });
  });

  it('returns field errors from the shared rules', () => {
    const result = couponFormToInput({
      ...emptyCouponForm(),
      code: 'E',
      discountValue: '150',
      validFrom: '2026-12-10',
      validUntil: '2026-12-01',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(['code', 'discountValue', 'validUntil']);
  });

  it('flags a non-number instead of sending NaN', () => {
    const result = couponFormToInput({ ...emptyCouponForm(), code: 'EID10', discountValue: 'abc' });
    expect(result).toMatchObject({ ok: false, errors: { discountValue: expect.any(String) } });
  });

  it('round-trips a stored coupon into the form', () => {
    expect(couponToForm(coupon())).toEqual({
      code: 'EID10',
      discountType: 'percentage',
      discountValue: '10',
      minOrderAmount: '1000',
      maxDiscountAmount: '300',
      usageLimit: '50',
      validFrom: '2026-12-01',
      validUntil: '2026-12-31',
      isActive: true,
    });
  });
});
