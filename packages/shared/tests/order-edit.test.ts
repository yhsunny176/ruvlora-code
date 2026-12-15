import { describe, it, expect } from 'vitest';
import {
  AdminOrderEditDetailsSchema,
  AdminOrderEditItemsSchema,
  AdminOrderIdsSchema,
} from '../src';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

describe('AdminOrderIdsSchema', () => {
  it('dedupes ids and needs 1–100', () => {
    expect(AdminOrderIdsSchema.parse({ ids: [id(1), id(1), id(2)] }).ids).toEqual([id(1), id(2)]);
    expect(AdminOrderIdsSchema.safeParse({ ids: [] }).success).toBe(false);
    expect(AdminOrderIdsSchema.safeParse({ ids: ['x'] }).success).toBe(false);
  });
});

describe('AdminOrderEditDetailsSchema', () => {
  it('keeps only the fields that were sent', () => {
    expect(AdminOrderEditDetailsSchema.parse({ customerName: ' Rahim ' })).toEqual({
      customerName: 'Rahim',
    });
  });

  it('normalises the phone and lets notes and email be cleared', () => {
    expect(
      AdminOrderEditDetailsSchema.parse({
        customerPhone: '+8801712345678',
        customerEmail: '',
        adminNotes: ' ',
      }),
    ).toEqual({ customerPhone: '01712345678', customerEmail: null, adminNotes: null });
  });

  it('rejects an empty edit and bad values', () => {
    expect(AdminOrderEditDetailsSchema.safeParse({}).success).toBe(false);
    expect(AdminOrderEditDetailsSchema.safeParse({ customerPhone: '123' }).success).toBe(false);
    expect(AdminOrderEditDetailsSchema.safeParse({ customerEmail: 'nope' }).success).toBe(false);
  });
});

describe('AdminOrderEditItemsSchema', () => {
  it('accepts items with a discount and an optional delivery charge', () => {
    expect(
      AdminOrderEditItemsSchema.parse({
        items: [{ variantId: id(1), quantity: 2 }],
        discount: { type: 'fixed_amount', value: 50 },
      }),
    ).toEqual({
      items: [{ variantId: id(1), quantity: 2, isGift: false }],
      discount: { type: 'fixed_amount', value: 50 },
    });
  });

  it('needs at least one item and unique variants', () => {
    expect(AdminOrderEditItemsSchema.safeParse({ items: [], discount: null }).success).toBe(false);
    expect(
      AdminOrderEditItemsSchema.safeParse({
        items: [
          { variantId: id(1), quantity: 1 },
          { variantId: id(1), quantity: 1 },
        ],
        discount: null,
      }).success,
    ).toBe(false);
  });
});
