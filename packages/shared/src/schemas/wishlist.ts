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

// ---------------------------------------------------------------------------
// Admin wishlist report (GET /admin/wishlists, GET /admin/wishlists/:productId/customers)
// ---------------------------------------------------------------------------

/** Product stock: out = none left in active sizes, low = an active size at or under its alert. */
export const WishlistStockFilterEnum = z.enum(['all', 'in', 'low', 'out']);

export const AdminWishlistQuerySchema = z.object({
  stock: WishlistStockFilterEnum.default('all'),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminWishlistItemSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  brandName: z.string().nullable(),
  imageUrl: z.string().nullable(),
  /** Unpublished products stay listed: shoppers still want them. */
  isActive: z.boolean(),
  saves: z.number(),
  lastSavedAt: z.string(),
  totalStock: z.number(),
  level: z.enum(['in', 'low', 'out']),
});

export const AdminWishlistListSchema = z.object({
  items: z.array(AdminWishlistItemSchema),
  /** Wishlisted products by stock level (ignore the tab, respect the search). */
  counts: z.object({ all: z.number(), low: z.number(), out: z.number() }),
  totals: z.object({ saves: z.number(), customers: z.number() }),
  meta: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
});

export const AdminWishlistCustomerSchema = z.object({
  name: z.string(),
  /** Null when the viewer lacks `customers.view`. */
  email: z.string().nullable(),
  phone: z.string().nullable(),
  /** Admin customer record (orders), when this account has one and contacts are visible. */
  customerId: z.string().nullable(),
  savedAt: z.string(),
});

export const AdminWishlistCustomersSchema = z.object({
  productName: z.string(),
  contactsHidden: z.boolean(),
  customers: z.array(AdminWishlistCustomerSchema),
});

export type WishlistStockFilter = z.infer<typeof WishlistStockFilterEnum>;
export type AdminWishlistQuery = z.infer<typeof AdminWishlistQuerySchema>;
export type AdminWishlistItem = z.infer<typeof AdminWishlistItemSchema>;
export type AdminWishlistList = z.infer<typeof AdminWishlistListSchema>;
export type AdminWishlistCustomer = z.infer<typeof AdminWishlistCustomerSchema>;
export type AdminWishlistCustomers = z.infer<typeof AdminWishlistCustomersSchema>;
