import { describe, it, expect } from 'vitest';
import { AdminManualOrderSchema, CreateOrderDtoSchema, toLocalBdPhone } from '../src';

const uuid = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

const base = {
  customerName: 'Rahim Uddin',
  customerPhone: '+8801712345678',
  deliveryAddress: 'House 1, Road 2',
  deliveryDistrict: 'Dhaka',
  deliveryCity: 'Dhanmondi',
  deliveryZoneId: uuid(1),
  items: [{ variantId: uuid(2), quantity: 2 }],
  source: 'phone',
};

describe('toLocalBdPhone', () => {
  it('stores every common spelling as 01…', () => {
    expect(toLocalBdPhone('+8801712345678')).toBe('01712345678');
    expect(toLocalBdPhone('8801712345678')).toBe('01712345678');
    expect(toLocalBdPhone('017 1234-5678')).toBe('01712345678');
  });
});

describe('AdminManualOrderSchema', () => {
  it('defaults to confirmed, normalises the phone and blanks optional fields', () => {
    const parsed = AdminManualOrderSchema.parse({ ...base, customerEmail: '  ', note: ' ' });
    expect(parsed).toMatchObject({
      customerPhone: '01712345678',
      customerEmail: null,
      initialStatus: 'confirmed',
      discount: null,
      deliveryChargeOverride: null,
      note: null,
      blocklistOverrideReason: null,
    });
  });

  it('rejects the web source, bad phones and empty carts', () => {
    expect(AdminManualOrderSchema.safeParse({ ...base, source: 'web' }).success).toBe(false);
    expect(AdminManualOrderSchema.safeParse({ ...base, customerPhone: '0123' }).success).toBe(
      false,
    );
    expect(AdminManualOrderSchema.safeParse({ ...base, items: [] }).success).toBe(false);
  });

  it('rejects the same variant twice', () => {
    const result = AdminManualOrderSchema.safeParse({
      ...base,
      items: [
        { variantId: uuid(2), quantity: 1 },
        { variantId: uuid(2), quantity: 1 },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('defaults isGift to false and allows the same variant once paid and once as a gift', () => {
    const parsed = AdminManualOrderSchema.parse({
      ...base,
      items: [
        { variantId: uuid(2), quantity: 2 },
        { variantId: uuid(2), quantity: 1, isGift: true },
      ],
    });
    expect(parsed.items.map((item) => item.isGift)).toEqual([false, true]);
  });

  it('rejects the same variant as two gift lines', () => {
    const result = AdminManualOrderSchema.safeParse({
      ...base,
      items: [
        { variantId: uuid(2), quantity: 1, isGift: true },
        { variantId: uuid(2), quantity: 1, isGift: true },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('lets a gift carry a special price; free when left out; never on a paid line', () => {
    const parsed = AdminManualOrderSchema.parse({
      ...base,
      items: [
        { variantId: uuid(2), quantity: 1, isGift: true, giftPrice: 500 },
        { variantId: uuid(3), quantity: 1, isGift: true },
      ],
    });
    expect(parsed.items.map((item) => item.giftPrice)).toEqual([500, undefined]);
    const paidWithPrice = AdminManualOrderSchema.safeParse({
      ...base,
      items: [{ variantId: uuid(2), quantity: 1, giftPrice: 500 }],
    });
    expect(paidWithPrice.success).toBe(false);
    const negative = AdminManualOrderSchema.safeParse({
      ...base,
      items: [{ variantId: uuid(2), quantity: 1, isGift: true, giftPrice: -1 }],
    });
    expect(negative.success).toBe(false);
  });

  it('accepts a gift-only order (giveaway)', () => {
    const result = AdminManualOrderSchema.safeParse({
      ...base,
      items: [{ variantId: uuid(3), quantity: 1, isGift: true }],
    });
    expect(result.success).toBe(true);
  });

  it('storefront checkout drops isGift, so a customer cannot order a free item', () => {
    const parsed = CreateOrderDtoSchema.parse({
      ...base,
      customerPhone: '01712345678',
      turnstileToken: 'x'.repeat(24),
      items: [{ variantId: uuid(3), quantity: 1, isGift: true }],
    });
    expect(parsed.items[0]).not.toHaveProperty('isGift');
  });

  it('accepts a discount and a delivery override but caps percentages at 100', () => {
    expect(
      AdminManualOrderSchema.parse({
        ...base,
        discount: { type: 'fixed_amount', value: 200 },
        deliveryChargeOverride: 0,
      }),
    ).toMatchObject({ discount: { type: 'fixed_amount', value: 200 }, deliveryChargeOverride: 0 });
    expect(
      AdminManualOrderSchema.safeParse({ ...base, discount: { type: 'percentage', value: 120 } })
        .success,
    ).toBe(false);
  });
});

describe('AdminManualOrderSchema orderDate', () => {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

  it('defaults to null (the server uses the current time)', () => {
    expect(AdminManualOrderSchema.parse(base).orderDate).toBeNull();
    expect(AdminManualOrderSchema.parse({ ...base, orderDate: null }).orderDate).toBeNull();
  });

  it('accepts a past date with an offset', () => {
    const value = daysAgo(3);
    expect(AdminManualOrderSchema.parse({ ...base, orderDate: value }).orderDate).toBe(value);
    expect(
      AdminManualOrderSchema.safeParse({ ...base, orderDate: '2026-11-20T14:30:00+06:00' }).success,
    ).toBe(true);
  });

  it('rejects future dates, dates over a year old and non-dates', () => {
    const future = new Date(Date.now() + 60 * 60_000).toISOString();
    expect(AdminManualOrderSchema.safeParse({ ...base, orderDate: future }).success).toBe(false);
    expect(AdminManualOrderSchema.safeParse({ ...base, orderDate: daysAgo(400) }).success).toBe(
      false,
    );
    expect(AdminManualOrderSchema.safeParse({ ...base, orderDate: 'yesterday' }).success).toBe(
      false,
    );
  });
});
