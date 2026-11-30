import { describe, it, expect } from 'vitest';
import { AdminManualOrderSchema, toLocalBdPhone } from '../src';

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
