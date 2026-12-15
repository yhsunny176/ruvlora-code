import { z } from 'zod';
import {
  BangladeshPhoneRegex,
  OrderItemDtoSchema,
  OrderStatusEnum,
  RESTOCKING_ORDER_STATUSES,
  requireReasonForRestock,
  statusNoteField,
} from './order';
import { AdminFraudCheckSchema, FraudRiskEnum } from './fraud-check';
import { VARIANT_TYPE_LABELS } from './catalog';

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
 * Order statuses. Owner decision (2026-12-08): an admin can move an order from any status
 * to any other. Stock follows the status in the API: moving into Cancelled/Returned puts the
 * items back, moving out of them takes the items from stock again.
 */
export function nextOrderStatuses(status: string): readonly OrderStatus[] {
  const parsed = OrderStatusEnum.safeParse(status);
  return parsed.success ? OrderStatusEnum.options.filter((s) => s !== parsed.data) : [];
}

export function isValidOrderTransition(from: string, to: string): boolean {
  return nextOrderStatuses(from).some((status) => status === to);
}

/** True while the order's items are taken out of stock (everything but cancel/return). */
export function orderStatusHoldsStock(status: string): boolean {
  const parsed = OrderStatusEnum.safeParse(status);
  return parsed.success && !RESTOCKING_ORDER_STATUSES.has(parsed.data);
}

const STATUS_NAMES: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

/** History note used when the admin leaves the note blank. */
export function defaultOrderStatusNote(status: OrderStatus): string {
  return `Marked as ${STATUS_NAMES[status]}`;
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

/** Query param list of order statuses (`status=a,b` or repeated). */
export const OrderStatusListQuerySchema = statusList;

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
    /** `trash` lists orders moved to trash; everything else ignores them. */
    view: z.enum(['active', 'trash']).default('active'),
    /** Courier-history risk; `unchecked` = no finished (`done`) check yet. */
    risk: z.enum([...FraudRiskEnum.options, 'unchecked']).optional(),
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
  /** Set when the order is in the trash. */
  deletedAt: isoDateTime.nullable().optional(),
  /** Why a cancelled/returned order ended (cancel reason or return note); null otherwise. */
  reason: z.string().nullable().optional(),
  /** Courier fraud check; null when the order has none (couriers only on the detail). */
  fraudCheck: AdminFraudCheckSchema.nullable().optional(),
});

export const AdminOrderStatusCountsSchema = z.object({
  all: z.number().int(),
  pending: z.number().int(),
  confirmed: z.number().int(),
  processing: z.number().int(),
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
  /** Free gift line (unitPrice 0, originalUnitPrice = its worth). */
  isGift: z.boolean(),
  /** The product's primary image URL (current, not a snapshot); null when it has none. */
  image: z.string().nullable(),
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
  /** Null for orders placed before the district was stored. */
  deliveryDistrict: z.string().nullable(),
  zone: z.object({ id: z.string().uuid(), name: z.string(), charge: money }).nullable(),
  paymentMethod: z.literal('COD'),
  cancelReason: z.string().nullable(),
  adminNotes: z.string().nullable(),
  courierNotes: z.string().nullable(),
  ipAddress: z.string().nullable(),
  turnstileVerified: z.boolean(),
  createdBy: z.object({ id: z.string().uuid(), name: z.string().nullable() }).nullable(),
  updatedAt: isoDateTime,
  deletedBy: z.object({ id: z.string().uuid(), name: z.string().nullable() }).nullable().optional(),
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

/**
 * Label snapshotted on an order item and shown in admin/invoices, e.g. "100 ml · Tester Unit".
 * The default full bottle shows just the volume. Stored labels are never rebuilt, so old orders
 * keep their old names ("10 ml · Travel Decant").
 */
export function buildOrderVariantLabel(variant: {
  volumeMl: number;
  variantType: string | null | undefined;
}): string {
  const volume = `${variant.volumeMl} ml`;
  const type = variant.variantType;
  if (type === 'full_presentation' || !type || !Object.hasOwn(VARIANT_TYPE_LABELS, type)) {
    return volume;
  }
  return `${volume} · ${VARIANT_TYPE_LABELS[type as keyof typeof VARIANT_TYPE_LABELS]}`;
}

/** "+8801712345678" / "8801712345678" / "017 1234-5678" -> "01712345678", the local form orders store. (Auth uses `normalizeBdPhone`, which returns +880….) */
export function toLocalBdPhone(phone: string): string {
  const compact = phone.replace(/[\s-]/g, '');
  return compact.replace(/^\+?880/, '0');
}

/** Sources an admin can pick for a manual order (the storefront is always 'web'). */
export const ManualOrderSourceEnum = OrderSourceEnum.exclude(['web']);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null));

/** A manual order's custom date may be this far ahead of the server clock (clock drift). */
const MANUAL_ORDER_DATE_SKEW_MS = 5 * 60_000;
/** ...and at most this far back. */
const MANUAL_ORDER_DATE_MAX_AGE_MS = 366 * 24 * 60 * 60_000;

/** When an admin-entered order was taken: never in the future, at most a year back. */
const adminOrderDate = isoDateTime
  .refine((value) => Date.parse(value) <= Date.now() + MANUAL_ORDER_DATE_SKEW_MS, {
    message: 'Order date cannot be in the future',
  })
  .refine((value) => Date.parse(value) >= Date.now() - MANUAL_ORDER_DATE_MAX_AGE_MS, {
    message: 'Order date can be at most a year ago',
  });

/** POST /admin/orders/manual — an order taken by phone, WhatsApp, Facebook, in person… */
export const AdminManualOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
  customerPhone: z
    .string()
    .transform(toLocalBdPhone)
    .pipe(z.string().regex(BangladeshPhoneRegex, 'Enter a Bangladesh mobile number (01XXXXXXXXX)')),
  customerEmail: z
    .string()
    .trim()
    .max(255)
    .nullable()
    .optional()
    .transform((value) => (value ? value : null))
    .pipe(z.string().email('Invalid email address').nullable()),
  deliveryAddress: z.string().trim().min(5, 'Enter the delivery address').max(500),
  deliveryDistrict: z.string().trim().min(2, 'District is required').max(100),
  deliveryCity: z.string().trim().min(2, 'Area / thana is required').max(100),
  deliveryZoneId: z.string().uuid('Choose a delivery zone'),
  items: z
    .array(
      OrderItemDtoSchema.extend({
        quantity: z.number().int().min(1).max(50),
        /** Gift line (admin orders only, never checkout): free unless `giftPrice` is set. */
        isGift: z.boolean().default(false),
        /** Special price per unit for a gift (a discount for this customer); omit = free. */
        giftPrice: z.number().min(0, 'Gift price cannot be negative').max(100000).optional(),
      }).refine((item) => item.giftPrice === undefined || item.isGift, {
        message: 'Only a gift can have a gift price',
        path: ['giftPrice'],
      }),
    )
    .min(1, 'Add at least one product or gift')
    .max(30, 'At most 30 different products per order')
    .refine(
      (items) =>
        new Set(items.map((item) => `${item.variantId}:${item.isGift}`)).size === items.length,
      'Each product variant can be added only once; change its quantity instead',
    ),
  source: ManualOrderSourceEnum,
  initialStatus: z.enum(['pending', 'confirmed']).default('confirmed'),
  /** Extra discount on the subtotal (after product discounts). */
  discount: z
    .object({
      type: z.enum(['percentage', 'fixed_amount']),
      value: z.number().positive('Discount must be more than 0'),
    })
    .refine((d) => d.type !== 'percentage' || d.value <= 100, {
      message: 'A percentage discount cannot be more than 100%',
      path: ['value'],
    })
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  /** Replaces the zone's delivery charge (e.g. free delivery). */
  deliveryChargeOverride: z
    .number()
    .min(0)
    .max(100000)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  /** Order note: printed on the invoice. */
  note: optionalText(500),
  /** Owner only: place the order even though the phone is blocklisted. */
  blocklistOverrideReason: optionalText(300),
  /**
   * When the order was actually taken (e.g. entering yesterday's phone orders today).
   * Null = now. Up to a year back, never in the future.
   */
  orderDate: adminOrderDate
    .nullable()
    .optional()
    .transform((value) => value ?? null),
});

export const AdminManualOrderResultSchema = z.object({
  orderId: z.string().uuid(),
  orderNumber: z.string(),
  status: OrderStatusEnum,
  totalAmount: z.number(),
});

/** GET /admin/orders/lookup/customer?phone= */
export const AdminCustomerLookupSchema = z.object({
  found: z.boolean(),
  phone: z.string(),
  customer: z
    .object({
      name: z.string(),
      email: z.string().nullable(),
      defaultAddress: z.string().nullable(),
      defaultCity: z.string().nullable(),
    })
    .nullable(),
  orders: z.object({
    total: z.number().int(),
    delivered: z.number().int(),
    returned: z.number().int(),
    cancelled: z.number().int(),
  }),
  /** Blocklist reason when the phone is blocked, else null. */
  blockedReason: z.string().nullable(),
});

/** GET /admin/orders/lookup/customers?q= : past customers by part of the phone or the name. */
/** Empty `q` = the most recent customers (picker just opened). */
export const AdminCustomerSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(60)
    .default('')
    .refine((q) => q === '' || q.length >= 2, 'Type at least 2 characters'),
});

/** A saved customer with the details of their latest order, if any (manual order autofill). */
export const AdminCustomerSuggestionSchema = z.object({
  customerId: z.string().uuid(),
  /** Local form, 01XXXXXXXXX: the number that matched, else the primary. */
  phone: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  district: z.string().nullable(),
  /** Upazila / area of the latest order. */
  city: z.string().nullable(),
  /** Orders not in Trash (0 for a customer added by hand). */
  orderCount: z.number().int(),
  /** Null when the customer has no orders yet. */
  lastOrderAt: z.string().nullable(),
  /** Saved addresses, default first then most recently used (max 10). */
  addresses: z
    .array(
      z.object({
        id: z.string().uuid(),
        label: z.string().nullable(),
        district: z.string().nullable(),
        city: z.string().nullable(),
        address: z.string(),
        isDefault: z.boolean(),
      }),
    )
    .default([]),
});

export const AdminCustomerSearchResponseSchema = z.object({
  items: z.array(AdminCustomerSuggestionSchema),
});

/** GET /admin/orders/lookup/variants?q= */
export const AdminVariantSearchItemSchema = z.object({
  variantId: z.string().uuid(),
  productId: z.string().uuid(),
  productName: z.string(),
  brandName: z.string().nullable(),
  variantLabel: z.string(),
  sku: z.string(),
  /** Price the customer pays (after the product discount). */
  unitPrice: z.number(),
  /** Pre-discount selling price. */
  originalUnitPrice: z.number(),
  stock: z.number().int(),
  /** False for unpublished products (can still be sold by phone). */
  productPublished: z.boolean(),
  image: z.string().nullable(),
});

export const AdminVariantSearchResponseSchema = z.object({
  items: z.array(AdminVariantSearchItemSchema),
});

/** Body for trash / restore / permanent delete of several orders. */
export const AdminOrderIdsSchema = z.object({
  ids: z
    .array(z.string().uuid())
    .min(1, 'Select at least one order')
    .max(100, 'Select at most 100 orders')
    .transform((ids) => [...new Set(ids)]),
});

/** POST /admin/orders/status — move several orders to one status (each order on its own). */
export const AdminOrderBulkStatusSchema = AdminOrderIdsSchema.extend({
  status: OrderStatusEnum,
  note: statusNoteField,
}).superRefine(requireReasonForRestock);

/** Per-order outcome of a bulk trash / restore / delete / status change. */
export const AdminOrderBulkResultSchema = z.object({
  done: z.array(z.object({ id: z.string().uuid(), orderNumber: z.string() })),
  skipped: z.array(z.object({ id: z.string().uuid(), reason: z.string() })),
});

const editText = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max).optional();

/** PATCH /admin/orders/:id — customer, delivery and notes (any status). Send only changed fields. */
export const AdminOrderEditDetailsSchema = z
  .object({
    customerName: editText(2, 150, 'Name must be at least 2 characters'),
    customerPhone: z
      .string()
      .transform(toLocalBdPhone)
      .pipe(
        z.string().regex(BangladeshPhoneRegex, 'Enter a Bangladesh mobile number (01XXXXXXXXX)'),
      )
      .optional(),
    customerEmail: z
      .string()
      .trim()
      .max(255)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v ? v : null))
      .pipe(z.string().email('Invalid email address').nullable().optional()),
    deliveryAddress: editText(5, 500, 'Enter the delivery address'),
    /** Changing the district also moves the order to that district's zone. */
    deliveryDistrict: editText(2, 100, 'District is required'),
    deliveryCity: editText(2, 100, 'Area / thana is required'),
    adminNotes: noteField,
    courierNotes: noteField,
    /** Moves the order's date (created_at); the order number stays. */
    orderDate: adminOrderDate.optional(),
  })
  .transform(
    (value) =>
      Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as typeof value,
  )
  .refine((value) => Object.keys(value).length > 0, { message: 'Nothing to update' });

/** PUT /admin/orders/:id/items — products, extra discount and delivery (Pending/Confirmed only). */
export const AdminOrderEditItemsSchema = z.object({
  items: AdminManualOrderSchema.shape.items,
  /** Order-level discount after editing (replaces any coupon or earlier discount). */
  discount: AdminManualOrderSchema.shape.discount,
  /** New delivery charge; omit to keep the order's current charge. */
  deliveryCharge: z.number().min(0).max(100000).optional(),
});

/** `GET /admin/orders/returns-summary`: calendar days in Asia/Dhaka, inclusive. */
export const AdminReturnsSummaryQuerySchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'Start date must be on or before the end date',
    path: ['from'],
  });

export const AdminReturnReasonSchema = z.object({
  reason: z.string(),
  count: z.number().int(),
});

/**
 * Cancellations and returns for orders placed in the range (same basis as the All Orders
 * date filter; trashed orders excluded).
 */
export const AdminReturnsSummarySchema = z.object({
  cancelled: z.number().int(),
  returned: z.number().int(),
  delivered: z.number().int(),
  /** returned / (delivered + returned), 0..1; null when neither happened. */
  returnRate: z.number().nullable(),
  /** Units put back in stock by these cancellations and returns. */
  unitsRestocked: z.number().int(),
  /** Most common reasons first (at most 5). */
  topReasons: z.array(AdminReturnReasonSchema),
});

/**
 * `GET /admin/orders/new-count`: storefront orders placed after `since` (the time the admin
 * last looked at the Orders list). No `since` = first poll; the answer only sets a baseline.
 */
export const AdminNewOrdersQuerySchema = z.object({
  since: z.iso.datetime({ offset: true }).optional(),
});

export const AdminNewOrdersSchema = z.object({
  count: z.number().int().nonnegative(),
  /** When the newest counted order was placed; null when nothing is new. */
  latestAt: z.iso.datetime({ offset: true }).nullable(),
  /** The API's clock, so the baseline never depends on the admin's device clock. */
  serverTime: z.iso.datetime({ offset: true }),
});
