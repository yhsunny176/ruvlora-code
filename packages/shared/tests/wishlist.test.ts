import { describe, expect, it } from 'vitest';
import {
  PublicProductListQuerySchema,
  WISHLIST_MAX,
  WishlistMergeSchema,
  WishlistProductIdSchema,
} from '../src';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('wishlist schemas', () => {
  it('merges a guest list without duplicates, keeping order', () => {
    expect(WishlistMergeSchema.parse({ productIds: [A, B, A] }).productIds).toEqual([A, B]);
  });

  it('rejects ids that are not product uuids', () => {
    expect(WishlistProductIdSchema.safeParse('../etc').success).toBe(false);
    expect(WishlistMergeSchema.safeParse({ productIds: ['x'] }).success).toBe(false);
  });

  it('caps the merge body so a script cannot send thousands of ids', () => {
    const many = Array.from(
      { length: WISHLIST_MAX * 4 + 1 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    expect(WishlistMergeSchema.safeParse({ productIds: many }).success).toBe(false);
  });

  it('lets the public product list filter by up to 50 ids', () => {
    expect(PublicProductListQuerySchema.parse({ ids: `${A},${B}` }).ids).toEqual([A, B]);
    expect(PublicProductListQuerySchema.safeParse({ ids: 'nope' }).success).toBe(false);
  });
});

describe('admin wishlist report schemas', () => {
  it('defaults to every stock level, page 1 of 20', async () => {
    const { AdminWishlistQuerySchema } = await import('../src');
    expect(AdminWishlistQuerySchema.parse({})).toEqual({ stock: 'all', page: 1, limit: 20 });
    expect(AdminWishlistQuerySchema.safeParse({ stock: 'attention' }).success).toBe(false);
    expect(AdminWishlistQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});
