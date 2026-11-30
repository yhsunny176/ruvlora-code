import { z } from 'zod';
import { OrderStatusEnum } from './order';

type OrderStatus = z.infer<typeof OrderStatusEnum>;

/** Where an order came from: the storefront, or an admin taking it by hand. */
export const OrderSourceEnum = z.enum([
  'web',
  'phone',
  'whatsapp',
  'facebook',
  'instagram',
  'walk_in',
  'other',
]);

/**
 * The order state machine (unchanged; changes need owner approval).
 * Cancel/return restore stock in the API.
 */
export const ORDER_STATUS_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned', 'cancelled'],
  delivered: ['returned'],
  returned: [],
  cancelled: [],
};

export function nextOrderStatuses(status: string): readonly OrderStatus[] {
  return Object.hasOwn(ORDER_STATUS_TRANSITIONS, status)
    ? ORDER_STATUS_TRANSITIONS[status as OrderStatus]
    : [];
}

export function isValidOrderTransition(from: string, to: string): boolean {
  return nextOrderStatuses(from).some((status) => status === to);
}

const optionalSearch = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((value) => (value ? value : undefined));

/** `status=a,b` or `status=a&status=b`; duplicates removed. */
const statusList = z
  .union([z.string(), z.array(z.string())])
  .transform((value) =>
    (Array.isArray(value) ? value : [value])
      .flatMap((part) => part.split(','))
      .map((part) => part.trim())
      .filter(Boolean),
  )
  .pipe(z.array(OrderStatusEnum).min(1))
  .transform((statuses) => [...new Set(statuses)]);

export const AdminOrderSortEnum = z.enum(['newest', 'oldest', 'total_desc', 'total_asc']);

export const AdminOrderListQuerySchema = z
  .object({
    q: optionalSearch,
    status: statusList.optional(),
    /** Calendar days in Asia/Dhaka, inclusive. */
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    zoneId: z.string().uuid().optional(),
    source: OrderSourceEnum.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: AdminOrderSortEnum.default('newest'),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'Start date must be on or before the end date',
    path: ['from'],
  })
  .transform((query) => {
    // Drop keys that are undefined so the parsed query stays minimal.
    return Object.fromEntries(
      Object.entries(query).filter(([, value]) => value !== undefined),
    ) as typeof query;
  });

const money = z.number();
const isoDateTime = z.iso.datetime({ offset: true });

export const AdminOrderItemSummarySchema = z.object({
  productName: z.string(),
  variantLabel: z.string(),
  quantity: z.number().int(),
});

export const AdminOrderListItemSchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string(),
  customerName: z.string(),
  customerEmail: z.string().nullable(),
  customerPhone: z.string(),
  /** Items in order; the table shows the first and "+N more". */
  items: z.array(AdminOrderItemSummarySchema),
  itemCount: z.number().int(),
  totalQuantity: z.number().int(),
  subtotalAmount: money,
  /** Order-level discount plus per-item discounts where the original price is known. */
  discountTotal: money,
  deliveryCharge: money,
  totalAmount: money,
  /** Delivery zone name; null if the order has no zone. */
  shippingMethod: z.string().nullable(),
  status: OrderStatusEnum,
  source: OrderSourceEnum,
  createdAt: isoDateTime,
});

export const AdminOrderStatusCountsSchema = z.object({
  all: z.number().int(),
  pending: z.number().int(),
  confirmed: z.number().int(),
  shipped: z.number().int(),
  delivered: z.number().int(),
  returned: z.number().int(),
  cancelled: z.number().int(),
});

export const AdminOrderListResponseSchema = z.object({
  items: z.array(AdminOrderListItemSchema),
  meta: z.object({
    page: z.number().int(),
    limit: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  }),
  statusCounts: AdminOrderStatusCountsSchema,
});

export const AdminOrderDetailItemSchema = z.object({
  id: z.string().uuid(),
  variantId: z.string().uuid(),
  productName: z.string(),
  variantLabel: z.string(),
  sku: z.string(),
  volumeMl: z.number().int(),
  /** Charged (net) unit price. */
  unitPrice: money,
  /** Pre-discount unit price; null for orders placed before it was stored. */
  originalUnitPrice: money.nullable(),
  quantity: z.number().int(),
  totalPrice: money,
});

export const AdminOrderHistoryEntrySchema = z.object({
  id: z.string().uuid(),
  fromStatus: z.string(),
  toStatus: z.string(),
  note: z.string().nullable(),
  changedByAdminId: z.string().uuid().nullable(),
  changedByName: z.string().nullable(),
  createdAt: isoDateTime,
});

export const AdminOrderDetailSchema = AdminOrderListItemSchema.omit({ items: true }).extend({
  deliveryAddress: z.string(),
  deliveryCity: z.string(),
  zone: z.object({ id: z.string().uuid(), name: z.string(), charge: money }).nullable(),
  paymentMethod: z.literal('COD'),
  cancelReason: z.string().nullable(),
  adminNotes: z.string().nullable(),
  courierNotes: z.string().nullable(),
  ipAddress: z.string().nullable(),
  turnstileVerified: z.boolean(),
  createdBy: z.object({ id: z.string().uuid(), name: z.string().nullable() }).nullable(),
  updatedAt: isoDateTime,
  items: z.array(AdminOrderDetailItemSchema),
  statusHistory: z.array(AdminOrderHistoryEntrySchema),
  /** Past orders on the same phone number, including this one. */
  phoneHistory: z.object({
    total: z.number().int(),
    delivered: z.number().int(),
    returned: z.number().int(),
    cancelled: z.number().int(),
  }),
});

const noteField = z
  .string()
  .trim()
  .max(500, 'Note must be 500 characters or fewer')
  .nullable()
  .optional()
  .transform((value) => (value === undefined ? undefined : value ? value : null));

export const AdminOrderNotesSchema = z
  .object({ adminNotes: noteField, courierNotes: noteField })
  .refine((notes) => notes.adminNotes !== undefined || notes.courierNotes !== undefined, {
    message: 'Provide admin notes or courier notes',
  })
  .transform((notes) => {
    return Object.fromEntries(
      Object.entries(notes).filter(([, value]) => value !== undefined),
    ) as typeof notes;
  });

const VARIANT_FORMAT_LABELS: Readonly<Record<string, string>> = {
  tester_unit: 'Tester',
  decant: 'Travel Decant',
};

/**
 * Label snapshotted on an order item and shown in admin/invoices, e.g. "100 ml · Tester".
 * The default full bottle shows just the volume.
 */
export function buildOrderVariantLabel(variant: {
  volumeMl: number;
  variantType: string | null | undefined;
}): string {
  const volume = `${variant.volumeMl} ml`;
  const format = variant.variantType ? VARIANT_FORMAT_LABELS[variant.variantType] : undefined;
  return format ? `${volume} · ${format}` : volume;
}
