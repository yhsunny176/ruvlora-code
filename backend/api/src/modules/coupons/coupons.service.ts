import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import {
  AdminCouponCreateSchema,
  computeNetVariantPrice,
  couponRejectionMessage,
  couponStatus,
  evaluateCoupon,
  type CouponPreviewRequest,
  type CouponPreviewResponse,
  type CouponRuleInput,
  type AdminCoupon,
  type AdminCouponCreate,
  type AdminCouponList,
  type AdminCouponUpdate,
} from '@ruvlora/shared';
import { db } from '../../database';
import { coupons, orders, productVariants } from '../../database/schema';

type CouponRow = typeof coupons.$inferSelect;
type CouponWrite = Partial<typeof coupons.$inferInsert>;

const money = (value: number) => value.toFixed(2);
const optionalMoney = (value: number | null) => (value === null ? null : money(value));
const optionalDate = (value: string | null) => (value === null ? null : new Date(value));

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const direct = (error as { code?: unknown }).code;
  const cause = (error as { cause?: { code?: unknown } }).cause?.code;
  return direct === '23505' || cause === '23505';
}

/** The stored row in the shape the shared coupon rules take. */
export function toCouponRules(row: CouponRow): CouponRuleInput {
  return {
    discountType: row.discountType,
    discountValue: Number(row.discountValue),
    minOrderAmount: Number(row.minOrderAmount),
    maxDiscountAmount: row.maxDiscountAmount === null ? null : Number(row.maxDiscountAmount),
    usageLimit: row.usageLimit,
    usageCount: row.usageCount,
    validFrom: row.validFrom,
    validUntil: row.validUntil,
    isActive: row.isActive,
  };
}

export const couponNotFoundMessage = (code: string): string =>
  `Coupon "${code}" was not found. Please check the code.`;

export function toAdminCoupon(row: CouponRow, now: Date = new Date()): AdminCoupon {
  const rules = {
    isActive: row.isActive,
    validFrom: row.validFrom,
    validUntil: row.validUntil,
    usageLimit: row.usageLimit,
    usageCount: row.usageCount,
  };
  return {
    id: row.id,
    code: row.code,
    discountType: row.discountType === 'fixed_amount' ? 'fixed_amount' : 'percentage',
    discountValue: Number(row.discountValue),
    minOrderAmount: Number(row.minOrderAmount),
    maxDiscountAmount: row.maxDiscountAmount === null ? null : Number(row.maxDiscountAmount),
    usageLimit: row.usageLimit,
    usageCount: row.usageCount,
    validFrom: row.validFrom?.toISOString() ?? null,
    validUntil: row.validUntil?.toISOString() ?? null,
    isActive: row.isActive,
    status: couponStatus(rules, now),
    createdAt: row.createdAt.toISOString(),
  };
}

/** The stored coupon in the admin input shape, so an update can be re-checked as a whole. */
function toCreateShape(row: CouponRow): AdminCouponCreate {
  const coupon = toAdminCoupon(row);
  return {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    minOrderAmount: coupon.minOrderAmount,
    maxDiscountAmount: coupon.maxDiscountAmount,
    usageLimit: coupon.usageLimit,
    validFrom: coupon.validFrom,
    validUntil: coupon.validUntil,
    isActive: coupon.isActive,
  };
}

function toWrite(patch: AdminCouponUpdate): CouponWrite {
  const write: CouponWrite = {};
  if (patch.code !== undefined) write.code = patch.code;
  if (patch.discountType !== undefined) write.discountType = patch.discountType;
  if (patch.discountValue !== undefined) write.discountValue = money(patch.discountValue);
  if (patch.minOrderAmount !== undefined) write.minOrderAmount = money(patch.minOrderAmount);
  if (patch.maxDiscountAmount !== undefined) {
    write.maxDiscountAmount = optionalMoney(patch.maxDiscountAmount);
  }
  if (patch.usageLimit !== undefined) write.usageLimit = patch.usageLimit;
  if (patch.validFrom !== undefined) write.validFrom = optionalDate(patch.validFrom);
  if (patch.validUntil !== undefined) write.validUntil = optionalDate(patch.validUntil);
  if (patch.isActive !== undefined) write.isActive = patch.isActive;
  return write;
}

@Injectable()
export class CouponsService {
  async list(): Promise<AdminCouponList> {
    const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
    const now = new Date();
    return { items: rows.map((row) => toAdminCoupon(row, now)) };
  }

  async create(input: AdminCouponCreate): Promise<AdminCoupon> {
    const [created] = await this.writeOrConflict(() =>
      db
        .insert(coupons)
        .values({
          code: input.code,
          discountType: input.discountType,
          discountValue: money(input.discountValue),
          minOrderAmount: money(input.minOrderAmount),
          maxDiscountAmount: optionalMoney(input.maxDiscountAmount),
          usageLimit: input.usageLimit,
          validFrom: optionalDate(input.validFrom),
          validUntil: optionalDate(input.validUntil),
          isActive: input.isActive,
        })
        .returning(),
    );
    if (!created) throw new Error('Failed to create coupon');
    return toAdminCoupon(created);
  }

  async update(id: string, patch: AdminCouponUpdate): Promise<AdminCoupon> {
    const existing = await this.findOrThrow(id);

    const merged = AdminCouponCreateSchema.safeParse({ ...toCreateShape(existing), ...patch });
    if (!merged.success) {
      throw new BadRequestException(merged.error.issues[0]?.message ?? 'Invalid coupon');
    }
    if (patch.usageLimit !== undefined && patch.usageLimit !== null) {
      if (patch.usageLimit < existing.usageCount) {
        throw new BadRequestException(
          `Usage limit cannot be below the ${existing.usageCount} uses already made`,
        );
      }
    }

    const [updated] = await this.writeOrConflict(() =>
      db.update(coupons).set(toWrite(patch)).where(eq(coupons.id, id)).returning(),
    );
    if (!updated) throw new NotFoundException('Coupon not found');
    return toAdminCoupon(updated);
  }

  async setActive(id: string, isActive: boolean): Promise<AdminCoupon> {
    const [updated] = await db
      .update(coupons)
      .set({ isActive })
      .where(eq(coupons.id, id))
      .returning();
    if (!updated) throw new NotFoundException('Coupon not found');
    return toAdminCoupon(updated);
  }

  /** Only a coupon nobody has used can go; a used one is switched off instead. */
  async remove(id: string): Promise<{ id: string }> {
    const existing = await this.findOrThrow(id);
    const [orderRefs] = await db
      .select({ count: count() })
      .from(orders)
      .where(eq(orders.couponId, id));

    if (existing.usageCount > 0 || Number(orderRefs?.count ?? 0) > 0) {
      throw new ConflictException(
        'This coupon has been used on orders and cannot be deleted. Deactivate it instead.',
      );
    }

    await db.delete(coupons).where(eq(coupons.id, id));
    return { id };
  }

  /**
   * What a code would take off this bag right now, priced from the database exactly like
   * checkout. Checkout re-checks under a lock, so this never reserves a use.
   */
  async preview(input: CouponPreviewRequest): Promise<CouponPreviewResponse> {
    const variantIds = [...new Set(input.items.map((item) => item.variantId))];
    const variants = await db
      .select({
        id: productVariants.id,
        price: productVariants.price,
        discountType: productVariants.discountType,
        discountValue: productVariants.discountValue,
      })
      .from(productVariants)
      .where(and(inArray(productVariants.id, variantIds), eq(productVariants.isActive, true)));
    const byId = new Map(variants.map((v) => [v.id, v]));

    let subtotal = 0;
    for (const item of input.items) {
      const variant = byId.get(item.variantId);
      if (!variant) {
        throw new BadRequestException(
          'One or more items in your bag are no longer available. Please review your bag.',
        );
      }
      const unit = computeNetVariantPrice(
        Number(variant.price),
        variant.discountType,
        variant.discountValue === null ? null : Number(variant.discountValue),
      );
      subtotal += unit * item.quantity;
    }

    const [coupon] = await db.select().from(coupons).where(eq(coupons.code, input.code)).limit(1);
    if (!coupon) throw new BadRequestException(couponNotFoundMessage(input.code));

    const rules = toCouponRules(coupon);
    const result = evaluateCoupon(rules, subtotal, new Date());
    if (!result.ok) throw new BadRequestException(couponRejectionMessage(result.reason, rules));
    return { code: coupon.code, subtotal, discount: result.discount };
  }

  private async findOrThrow(id: string): Promise<CouponRow> {
    const [row] = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
    if (!row) throw new NotFoundException('Coupon not found');
    return row;
  }

  private async writeOrConflict<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A coupon with this code already exists');
      }
      throw error;
    }
  }
}
