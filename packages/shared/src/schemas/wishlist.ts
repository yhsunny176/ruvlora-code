import { z } from 'zod';

/** One account (or guest browser) keeps at most this many saved products; one shop page loads them all. */
export const WISHLIST_MAX = 50;

export const WishlistProductIdSchema = z.string().uuid('Product not found');

/** Guest list sent on sign-in, newest first. Extra ids beyond the cap are dropped, not rejected. */
export const WishlistMergeSchema = z.object({
  productIds: z
    .array(WishlistProductIdSchema)
    .max(WISHLIST_MAX * 4)
    .transform((ids) => [...new Set(ids)]),
});

/** The account's saved product ids, newest first. */
export const WishlistResponseSchema = z.object({
  productIds: z.array(WishlistProductIdSchema),
});

export type WishlistMerge = z.infer<typeof WishlistMergeSchema>;
export type WishlistResponse = z.infer<typeof WishlistResponseSchema>;
