import { describe, it, expect } from 'vitest';
import {
  CustomerProfileUpdateSchema,
  CustomerRegisterSchema,
  ProductWorkspaceSaveSchema,
  isSafeLink,
} from '../src';

const variant = (over: Record<string, unknown> = {}) => ({
  sku: 'KQ-100',
  volumeMl: 100,
  price: 1000,
  ...over,
});

const draft = (over: Record<string, unknown> = {}) =>
  ProductWorkspaceSaveSchema.safeParse({ saveMode: 'draft', name: 'Khamrah', ...over });

describe('F-22: a discount can never make the price ৳0', () => {
  it('accepts a 99% or a flat discount below the price', () => {
    expect(
      draft({ variants: [variant({ discountType: 'percentage', discountValue: 99 })] }).success,
    ).toBe(true);
    expect(
      draft({ variants: [variant({ discountType: 'flat', discountValue: 999 })] }).success,
    ).toBe(true);
    expect(draft({ basePrice: 500, discountType: 'flat', discountValue: 499 }).success).toBe(true);
  });

  it('rejects a variant percentage of 100 or more, or a flat discount at or above its price', () => {
    for (const over of [
      { discountType: 'percentage', discountValue: 100 },
      { discountType: 'percentage', discountValue: 150 },
      { discountType: 'flat', discountValue: 1000 },
      { discountType: 'flat', discountValue: 5000 },
    ]) {
      const r = draft({ variants: [variant(), variant({ sku: 'KQ-50', ...over })] });
      expect(r.success).toBe(false);
      expect(r.error?.issues[0]?.path).toEqual(['variants', 1, 'discountValue']);
    }
  });

  it('rejects a product-level discount that wipes out the base price', () => {
    const r = draft({ basePrice: 500, discountType: 'flat', discountValue: 500 });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['discountValue']);
    expect(draft({ basePrice: 500, discountType: 'percentage', discountValue: 100 }).success).toBe(
      false,
    );
  });

  it('ignores the discount value when no discount type is set', () => {
    expect(draft({ variants: [variant({ discountValue: 5000 })] }).success).toBe(true);
  });
});

describe('F-41: prices fit numeric(10,2)', () => {
  it('rejects prices above 99,999,999.99', () => {
    expect(draft({ variants: [variant({ price: 100_000_000 })] }).success).toBe(false);
    expect(draft({ variants: [variant({ compareAtPrice: 100_000_000 })] }).success).toBe(false);
    expect(draft({ basePrice: 100_000_000 }).success).toBe(false);
    expect(draft({ variants: [variant({ price: 99_999_999.99 })] }).success).toBe(true);
  });

  it('allows the same full-name length at register and on the profile', () => {
    const name = 'A'.repeat(120);
    expect(CustomerProfileUpdateSchema.safeParse({ fullName: name }).success).toBe(true);
    expect(
      CustomerRegisterSchema.safeParse({
        fullName: name,
        email: 'a@b.co',
        phone: '01712345678',
        password: 'Str0ng!Passw0rd',
        confirmPassword: 'Str0ng!Passw0rd',
        acceptTerms: true,
      }).success,
    ).toBe(true);
  });
});

describe('F-40: isSafeLink', () => {
  it('rejects a backslash path the browser reads as protocol-relative', () => {
    expect(isSafeLink('/\\evil.com')).toBe(false);
    expect(isSafeLink('//evil.com')).toBe(false);
    expect(isSafeLink('/shop')).toBe(true);
  });
});
