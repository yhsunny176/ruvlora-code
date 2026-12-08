import { z } from 'zod';
import { OrderStatusEnum } from './order';

export const AdminCustomerSortEnum = z.enum(['recent', 'orders', 'spent']);

/**
 * Directory tabs. `repeat` = 2+ delivered orders; `risky` = at least one cancelled or returned
 * order; `blocked` = phone on the COD blocklist.
 */
export const AdminCustomerSegmentEnum = z.enum(['all', 'repeat', 'risky', 'blocked']);

export const AdminCustomerListQuerySchema = z.object({
  /** Part of the phone (3+ digits) or the name. */
  q: z.string().trim().min(1).max(100).optional(),
  sort: AdminCustomerSortEnum.default('recent'),
  segment: AdminCustomerSegmentEnum.default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** Order outcomes for one customer (orders in Trash are left out). */
export const AdminCustomerOrderStatsSchema = z.object({
  total: z.number().int(),
  delivered: z.number().int(),
  cancelled: z.number().int(),
  returned: z.number().int(),
  /** Pending, confirmed, processing or shipped. */
  open: z.number().int(),
});

export const AdminCustomerListItemSchema = z.object({
  id: z.string().uuid(),
  phone: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  /** District of the latest order. */
  district: z.string().nullable(),
  orders: AdminCustomerOrderStatsSchema,
  /** Sum of delivered order totals, BDT. */
  totalSpent: z.number(),
  lastOrderAt: z.string().nullable(),
  isBlocked: z.boolean(),
  createdAt: z.string(),
});

export const AdminCustomerListResponseSchema = z.object({
  items: z.array(AdminCustomerListItemSchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
});

export const AdminCustomerOrderSchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string(),
  status: OrderStatusEnum,
  totalAmount: z.number(),
  cancelReason: z.string().nullable(),
  createdAt: z.string(),
});

export const AdminCustomerDetailSchema = AdminCustomerListItemSchema.extend({
  address: z.string().nullable(),
  city: z.string().nullable(),
  /** The blocklist entry for this phone, when blocked. */
  block: z
    .object({
      id: z.string().uuid(),
      reason: z.string().nullable(),
      blockedBy: z.string().uuid().nullable(),
      createdAt: z.string(),
    })
    .nullable(),
  /** Newest first, at most 100. */
  recentOrders: z.array(AdminCustomerOrderSchema),
});

/** Counts for the stat cards (whole directory, not the current filter). */
export const AdminCustomerStatsSchema = z.object({
  total: z.number().int(),
  repeat: z.number().int(),
  risky: z.number().int(),
  blocked: z.number().int(),
});

export const AdminCustomerBlockSchema = z.object({
  reason: z.string().trim().min(1, 'Give a reason').max(500),
});

export type AdminCustomerSort = z.infer<typeof AdminCustomerSortEnum>;
export type AdminCustomerSegment = z.infer<typeof AdminCustomerSegmentEnum>;
export type AdminCustomerStats = z.infer<typeof AdminCustomerStatsSchema>;
export type AdminCustomerListQuery = z.infer<typeof AdminCustomerListQuerySchema>;
export type AdminCustomerOrderStats = z.infer<typeof AdminCustomerOrderStatsSchema>;
export type AdminCustomerListItem = z.infer<typeof AdminCustomerListItemSchema>;
export type AdminCustomerListResponse = z.infer<typeof AdminCustomerListResponseSchema>;
export type AdminCustomerOrder = z.infer<typeof AdminCustomerOrderSchema>;
export type AdminCustomerDetail = z.infer<typeof AdminCustomerDetailSchema>;
export type AdminCustomerBlock = z.infer<typeof AdminCustomerBlockSchema>;
