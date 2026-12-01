import { z } from 'zod';
import { DiscountTypeEnum, OrderItemDtoSchema } from './order';

/** What the admin table shows for a coupon right now. */
export const AdminCouponStatusEnum = z.enum([
  'active',
  'inactive',
  'scheduled',
  'expired',
  'used_up',
]);

const nullableMoney = z.number().positive().max(10_000_000).nullable();
const nullableDate = z.iso.datetime({ offset: true }).nullable();

const couponFields = {
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'Code must be at least 3 characters')
    .max(32, 'Code must be at most 32 characters')
    .regex(/^[A-Z0-9_-]+$/, 'Use letters, numbers, - or _ only'),
  discountType: DiscountTypeEnum,
  discountValue: z.number().positive('Discount must be above 0').max(10_000_000),
  minOrderAmount: z.number().min(0).max(10_000_000),
  maxDiscountAmount: nullableMoney,
  usageLimit: z.number().int().positive().max(1_000_000).nullable(),
  validFrom: nullableDate,
  validUntil: nullableDate,
  isActive: z.boolean(),
};

type CouponRuleShape = {
  discountType?: 'percentage' | 'fixed_amount' | undefined;
  discountValue?: number | undefined;
  validFrom?: string | null | undefined;
  validUntil?: string | null | undefined;
};

/** Rules that need more than one field; also re-checked by the API after merging an update. */
export function checkCouponRules(value: CouponRuleShape, ctx: z.RefinementCtx): void {
  if (
    value.discountType === 'percentage' &&
    value.discountValue !== undefined &&
    value.discountValue > 100
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['discountValue'],
      message: 'A percentage discount cannot be above 100',
    });
  }
  if (value.validFrom && value.validUntil && value.validFrom >= value.validUntil) {
    ctx.addIssue({
      code: 'custom',
      path: ['validUntil'],
      message: 'End date must be after the start date',
    });
  }
}

export const AdminCouponCreateSchema = z
  .object({
    ...couponFields,
    minOrderAmount: couponFields.minOrderAmount.default(0),
    maxDiscountAmount: couponFields.maxDiscountAmount.default(null),
    usageLimit: couponFields.usageLimit.default(null),
    validFrom: couponFields.validFrom.default(null),
    validUntil: couponFields.validUntil.default(null),
    isActive: couponFields.isActive.default(true),
  })
  .superRefine(checkCouponRules);

export const AdminCouponUpdateSchema = z
  .object(couponFields)
  .partial()
  .superRefine(checkCouponRules)
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const AdminCouponActiveSchema = z.object({ isActive: z.boolean() });

export const AdminCouponSchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  discountType: DiscountTypeEnum,
  discountValue: z.number(),
  minOrderAmount: z.number(),
  maxDiscountAmount: z.number().nullable(),
  usageLimit: z.number().int().nullable(),
  usageCount: z.number().int(),
  validFrom: z.string().nullable(),
  validUntil: z.string().nullable(),
  isActive: z.boolean(),
  status: AdminCouponStatusEnum,
  createdAt: z.string(),
});

export const AdminCouponListSchema = z.object({ items: z.array(AdminCouponSchema) });

export type AdminCouponStatus = z.infer<typeof AdminCouponStatusEnum>;
export type AdminCouponCreate = z.infer<typeof AdminCouponCreateSchema>;
export type AdminCouponUpdate = z.infer<typeof AdminCouponUpdateSchema>;
export type AdminCouponActive = z.infer<typeof AdminCouponActiveSchema>;
export type AdminCoupon = z.infer<typeof AdminCouponSchema>;
export type AdminCouponList = z.infer<typeof AdminCouponListSchema>;

/** Storefront "Apply" on a coupon: the server prices the bag itself, never trusts a subtotal. */
export const CouponPreviewRequestSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(50),
  items: z.array(OrderItemDtoSchema).min(1).max(20),
});

export const CouponPreviewResponseSchema = z.object({
  code: z.string(),
  subtotal: z.number(),
  discount: z.number(),
});

export type CouponPreviewRequest = z.infer<typeof CouponPreviewRequestSchema>;
export type CouponPreviewResponse = z.infer<typeof CouponPreviewResponseSchema>;
