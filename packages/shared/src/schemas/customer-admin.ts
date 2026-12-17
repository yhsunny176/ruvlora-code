import { z } from 'zod';
import { BangladeshPhoneRegex, OrderStatusEnum } from './order';
import { toLocalBdPhone } from './order-admin';
import { BANGLADESH_DISTRICTS } from '../bangladesh-locations';

export const AdminCustomerSortEnum = z.enum(['recent', 'orders', 'spent']);

/**
 * Directory tabs. `repeat` = 2+ delivered orders; `risky` = at least one cancelled or returned
 * order; `blocked` = phone on the COD blocklist.
 */
export const AdminCustomerSegmentEnum = z.enum(['all', 'repeat', 'risky', 'blocked']);

export const AdminCustomerListQuerySchema = z
  .object({
    /** Part of the phone (3+ digits) or the name. */
    q: z.string().trim().min(1).max(100).optional(),
    sort: AdminCustomerSortEnum.default('recent'),
    segment: AdminCustomerSegmentEnum.default('all'),
    /** Joined between these Asia/Dhaka calendar days, inclusive. */
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'Start date must be on or before the end date',
    path: ['from'],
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

/** One of a customer's numbers (01… form). */
export const AdminCustomerPhoneSchema = z.object({
  id: z.string().uuid(),
  phone: z.string(),
  label: z.string().nullable(),
  isPrimary: z.boolean(),
  /** On the COD blocklist. */
  isBlocked: z.boolean(),
});

/** A saved delivery address. Orders keep their own copy. */
export const AdminCustomerAddressSchema = z.object({
  id: z.string().uuid(),
  label: z.string().nullable(),
  district: z.string().nullable(),
  /** Area / upazila / thana. */
  city: z.string().nullable(),
  address: z.string(),
  isDefault: z.boolean(),
  lastUsedAt: z.string().nullable(),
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
  /** Orders this customer cancelled themselves from their account in the last 30 days. */
  selfCancels30d: z.number().int(),
  /** Newest first, at most 100. */
  recentOrders: z.array(AdminCustomerOrderSchema),
  /** Primary first. */
  phones: z.array(AdminCustomerPhoneSchema),
  /** Default first, then most recently used. */
  addresses: z.array(AdminCustomerAddressSchema),
});

/** Counts for the stat cards (whole directory, not the current filter). */
export const AdminCustomerStatsSchema = z.object({
  total: z.number().int(),
  repeat: z.number().int(),
  risky: z.number().int(),
  blocked: z.number().int(),
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

/** POST /admin/customers — a customer added by hand (phone stored as 01…). */
export const AdminCustomerCreateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
  phone: z
    .string()
    .transform(toLocalBdPhone)
    .pipe(z.string().regex(BangladeshPhoneRegex, 'Enter a Bangladesh mobile number (01XXXXXXXXX)')),
  email: optionalText(255).pipe(z.email('Enter a valid email address').nullable()),
  address: optionalText(500),
  /** Area / upazila / city. */
  city: optionalText(100),
  district: optionalText(100).refine((d) => d === null || KNOWN_DISTRICTS.has(d), {
    message: 'Choose a district from the list',
  }),
});

const localPhone = z
  .string()
  .transform(toLocalBdPhone)
  .pipe(z.string().regex(BangladeshPhoneRegex, 'Enter a Bangladesh mobile number (01XXXXXXXXX)'));

const KNOWN_DISTRICTS: ReadonlySet<string> = new Set(BANGLADESH_DISTRICTS);

/** PATCH /admin/customers/:id — name and email (numbers and addresses have their own routes). */
export const AdminCustomerUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
  email: optionalText(255).pipe(z.email('Enter a valid email address').nullable()),
});

/** POST /admin/customers/:id/phones */
export const AdminCustomerPhoneInputSchema = z.object({
  phone: localPhone,
  label: optionalText(30),
  isPrimary: z.boolean().default(false),
});

/** PATCH /admin/customers/:id/phones/:phoneId */
export const AdminCustomerPhoneUpdateSchema = z.object({
  label: optionalText(30),
  isPrimary: z.boolean().optional(),
});

/** POST / PUT /admin/customers/:id/addresses[/:addressId] */
export const AdminCustomerAddressInputSchema = z.object({
  label: optionalText(40),
  district: optionalText(100).refine((d) => d === null || KNOWN_DISTRICTS.has(d), {
    message: 'Choose a district from the list',
  }),
  city: optionalText(100),
  address: z.string().trim().min(5, 'Enter the full address (house, road, area)').max(500),
  isDefault: z.boolean().default(false),
});

/** POST /admin/customers/:id/merge — fold `sourceId` (a duplicate) into this customer. */
export const AdminCustomerMergeSchema = z.object({
  sourceId: z.string().uuid(),
});

/**
 * Normalized `district|area|address` used to spot the same address written differently
 * (case, spacing, punctuation). Must match the SQL in migration 0015.
 */
export function customerAddressKey(input: {
  district: string | null | undefined;
  city: string | null | undefined;
  address: string;
}): string {
  const norm = (value: string | null | undefined): string =>
    (value ?? '')
      .toLowerCase()
      .replace(/[ \t\r\n\f\v,.;:/#-]+/g, ' ')
      .trim();
  return `${norm(input.district)}|${norm(input.city)}|${norm(input.address)}`;
}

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
export type AdminCustomerCreate = z.infer<typeof AdminCustomerCreateSchema>;
export type AdminCustomerCreateInput = z.input<typeof AdminCustomerCreateSchema>;
export type AdminCustomerPhone = z.infer<typeof AdminCustomerPhoneSchema>;
export type AdminCustomerAddress = z.infer<typeof AdminCustomerAddressSchema>;
export type AdminCustomerUpdate = z.infer<typeof AdminCustomerUpdateSchema>;
export type AdminCustomerUpdateInput = z.input<typeof AdminCustomerUpdateSchema>;
export type AdminCustomerPhoneInput = z.infer<typeof AdminCustomerPhoneInputSchema>;
export type AdminCustomerPhoneUpdate = z.infer<typeof AdminCustomerPhoneUpdateSchema>;
export type AdminCustomerAddressInput = z.infer<typeof AdminCustomerAddressInputSchema>;
export type AdminCustomerAddressFormInput = z.input<typeof AdminCustomerAddressInputSchema>;
export type AdminCustomerMerge = z.infer<typeof AdminCustomerMergeSchema>;
export type AdminCustomerBlock = z.infer<typeof AdminCustomerBlockSchema>;
