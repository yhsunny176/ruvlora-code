/**
 * Coupon rules shared by checkout (server, under a row lock) and any storefront preview,
 * so the discount a shopper is shown is the discount they are charged.
 *
 * Percentage discounts round to whole taka and respect `maxDiscountAmount`; every
 * discount is capped at the subtotal.
 */

export type CouponRejectionReason =
  'inactive' | 'not_started' | 'expired' | 'usage_limit_reached' | 'below_min_order';

export interface CouponRuleInput {
  readonly discountType: 'percentage' | 'fixed_amount' | string;
  readonly discountValue: number;
  readonly minOrderAmount: number;
  readonly maxDiscountAmount: number | null;
  readonly usageLimit: number | null;
  readonly usageCount: number;
  readonly validFrom: Date | null;
  readonly validUntil: Date | null;
  readonly isActive: boolean;
}

export type CouponEvaluation =
  | { readonly ok: true; readonly discount: number }
  | { readonly ok: false; readonly reason: CouponRejectionReason };

export function evaluateCoupon(
  coupon: CouponRuleInput,
  subtotal: number,
  now: Date,
): CouponEvaluation {
  if (!coupon.isActive) return { ok: false, reason: 'inactive' };
  if (coupon.validFrom && now < coupon.validFrom) return { ok: false, reason: 'not_started' };
  if (coupon.validUntil && now > coupon.validUntil) return { ok: false, reason: 'expired' };
  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
    return { ok: false, reason: 'usage_limit_reached' };
  }
  if (subtotal < coupon.minOrderAmount) return { ok: false, reason: 'below_min_order' };

  let discount =
    coupon.discountType === 'percentage'
      ? Math.round((subtotal * coupon.discountValue) / 100)
      : coupon.discountValue;
  if (coupon.discountType === 'percentage' && coupon.maxDiscountAmount !== null) {
    discount = Math.min(discount, coupon.maxDiscountAmount);
  }
  return { ok: true, discount: Math.max(0, Math.min(discount, subtotal)) };
}

export function couponRejectionMessage(
  reason: CouponRejectionReason,
  coupon: Pick<CouponRuleInput, 'minOrderAmount'>,
): string {
  switch (reason) {
    case 'inactive':
      return 'This coupon is not active.';
    case 'not_started':
      return 'This coupon is not valid yet.';
    case 'expired':
      return 'This coupon has expired.';
    case 'usage_limit_reached':
      return 'This coupon has reached its usage limit.';
    case 'below_min_order':
      return `This coupon needs a subtotal of at least ৳${coupon.minOrderAmount.toLocaleString('en-US')}.`;
  }
}

export type CouponLifecycleStatus = 'active' | 'inactive' | 'scheduled' | 'expired' | 'used_up';

/** One label for the admin table; switched off wins, then dates, then usage. */
export function couponStatus(
  coupon: Pick<
    CouponRuleInput,
    'isActive' | 'validFrom' | 'validUntil' | 'usageLimit' | 'usageCount'
  >,
  now: Date,
): CouponLifecycleStatus {
  if (!coupon.isActive) return 'inactive';
  if (coupon.validUntil && now > coupon.validUntil) return 'expired';
  if (coupon.validFrom && now < coupon.validFrom) return 'scheduled';
  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) return 'used_up';
  return 'active';
}
