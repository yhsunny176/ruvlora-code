import { z } from 'zod';
import { BangladeshPhoneRegex } from './order';
import { toLocalBdPhone } from './order-admin';

export const ReviewStatusEnum = z.enum(['pending', 'approved', 'rejected']);
export const ReviewSourceEnum = z.enum(['customer', 'admin']);

const rating = z.coerce.number().int().min(1, 'Pick 1 to 5 stars').max(5, 'Pick 1 to 5 stars');
const comment = z.string().trim().min(1, 'Write a few words').max(1000);
const city = z.string().trim().min(1, 'Enter your city').max(40);

/** Storefront review form. Always saved as `pending`; the verified flag is decided by the API. */
export const ReviewSubmitSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(60),
  city,
  rating,
  comment,
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? toLocalBdPhone(v) : undefined))
    .refine((v) => v === undefined || BangladeshPhoneRegex.test(v), {
      message: 'Enter a valid Bangladesh mobile number',
    }),
  turnstileToken: z.string().min(10, 'Security verification token required'),
});

export const PublicReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

/** Approved review as shown on the product page: first name and city only. */
export const PublicReviewSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  city: z.string().nullable(),
  rating: z.number().int(),
  comment: z.string().nullable(),
  verifiedPurchase: z.boolean(),
  createdAt: z.string(),
});

export const PublicReviewsResponseSchema = z.object({
  items: z.array(PublicReviewSchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
  /** Mean of approved ratings, one decimal; null when there are none. */
  average: z.number().nullable(),
});

/** Manual entry of offline feedback; must belong to a real customer (PRODUCT.md: never fabricate). */
export const AdminReviewCreateSchema = z.object({
  productId: z.string().uuid('Pick a product'),
  customerId: z.string().uuid('Pick a customer'),
  city,
  rating,
  comment,
});

export const AdminReviewQuerySchema = z.object({
  status: ReviewStatusEnum.optional(),
  productId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminReviewStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});

export const AdminReviewSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  productName: z.string(),
  customerName: z.string(),
  customerPhone: z.string().nullable(),
  customerId: z.string().uuid().nullable(),
  city: z.string().nullable(),
  rating: z.number().int(),
  comment: z.string().nullable(),
  verifiedPurchase: z.boolean(),
  status: ReviewStatusEnum,
  source: ReviewSourceEnum,
  /** Admin who typed in a manual review. */
  createdBy: z.string().uuid().nullable(),
  createdByName: z.string().nullable(),
  createdAt: z.string(),
});

export const AdminReviewsResponseSchema = z.object({
  items: z.array(AdminReviewSchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
});

export type ReviewStatus = z.infer<typeof ReviewStatusEnum>;
export type ReviewSubmit = z.infer<typeof ReviewSubmitSchema>;
export type PublicReviewsQuery = z.infer<typeof PublicReviewsQuerySchema>;
export type PublicReview = z.infer<typeof PublicReviewSchema>;
export type PublicReviewsResponse = z.infer<typeof PublicReviewsResponseSchema>;
export type AdminReviewCreate = z.infer<typeof AdminReviewCreateSchema>;
export type AdminReviewQuery = z.infer<typeof AdminReviewQuerySchema>;
export type AdminReviewStatus = z.infer<typeof AdminReviewStatusSchema>;
export type AdminReview = z.infer<typeof AdminReviewSchema>;
export type AdminReviewsResponse = z.infer<typeof AdminReviewsResponseSchema>;
