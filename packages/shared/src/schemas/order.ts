import { z } from 'zod';

export const OrderStatusEnum = z.enum([
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
]);

export const PaymentMethodEnum = z.literal('COD');

export const DiscountTypeEnum = z.enum(['percentage', 'fixed_amount']);

export const BangladeshPhoneRegex = /^(?:\+8801|01)[3-9]\d{8}$/;

export const OrderItemDtoSchema = z.object({
  variantId: z.string().uuid('Valid variant ID required'),
  quantity: z
    .number()
    .int('Quantity must be an integer')
    .min(1, 'Quantity must be at least 1')
    .max(10, 'Maximum 10 units per order for fraud prevention'),
});

export const CreateOrderDtoSchema = z.object({
  customerName: z.string().min(2, 'Name must be at least 2 characters').max(150),
  customerPhone: z
    .string()
    .regex(
      BangladeshPhoneRegex,
      'Invalid Bangladesh phone number. Use 01XXXXXXXXX or +8801XXXXXXXXX',
    ),
  customerEmail: z.string().email('Invalid email address').optional().nullable(),
  deliveryAddress: z
    .string()
    .min(10, 'Please provide complete delivery address with house/road/area')
    .max(500),
  deliveryDistrict: z.string().trim().min(2, 'District is required').max(100),
  deliveryCity: z.string().min(2, 'City is required').max(100),
  deliveryZoneId: z.string().uuid('Valid delivery zone required'),
  couponCode: z.string().min(3).max(50).toUpperCase().optional().nullable(),
  orderNotes: z.string().max(500).optional().nullable(),
  items: z
    .array(OrderItemDtoSchema)
    .min(1, 'Order must contain at least one item')
    .max(20, 'An order can have at most 20 different products')
    // One line per variant, or two lines would get past the 10-unit cap.
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      items.forEach((item, index) => {
        if (seen.has(item.variantId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, 'variantId'],
            message: 'This product is in your bag twice. Combine it into one line.',
          });
        }
        seen.add(item.variantId);
      });
    }),
  turnstileToken: z.string().min(10, 'Security verification token required'),
});

type OrderStatusValue = z.infer<typeof OrderStatusEnum>;

/** Cancel and return put the items back in stock and must say why. */
export const RESTOCKING_ORDER_STATUSES: ReadonlySet<OrderStatusValue> = new Set([
  'cancelled',
  'returned',
]);

/** Optional note (blank means "use the default"); cancel/return need a 2+ character reason. */
export const statusNoteField = z
  .string()
  .trim()
  .max(500, 'Keep the note under 500 characters')
  .optional()
  .transform((note) => (note ? note : undefined));

export function requireReasonForRestock(
  value: { status: OrderStatusValue; note?: string | undefined },
  ctx: z.RefinementCtx,
): void {
  if (RESTOCKING_ORDER_STATUSES.has(value.status) && (value.note?.length ?? 0) < 2) {
    ctx.addIssue({
      code: 'custom',
      path: ['note'],
      message:
        value.status === 'cancelled'
          ? 'Enter a reason for cancelling'
          : 'Enter a reason for the return',
    });
  }
}

export const UpdateOrderStatusDtoSchema = z
  .object({
    status: OrderStatusEnum,
    note: statusNoteField,
    courierNotes: z.string().max(500).optional().nullable(),
  })
  .superRefine(requireReasonForRestock);

export const CouponSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().min(3).max(50).toUpperCase(),
  discountType: DiscountTypeEnum,
  discountValue: z.number().positive('Discount value must be positive'),
  minOrderAmount: z.number().min(0).default(0.0),
  maxDiscountAmount: z.number().positive().optional().nullable(),
  usageLimit: z.number().int().positive().optional().nullable(),
  usageCount: z.number().int().min(0).default(0),
  validFrom: z.string().datetime().optional().nullable(),
  validUntil: z.string().datetime().optional().nullable(),
  isActive: z.boolean().default(true),
});

/** What the storefront needs from `POST /checkout/cod` before it can show a receipt. */
export const CodCheckoutResponseSchema = z.object({
  orderNumber: z.string().trim().min(1),
  status: z.string().optional(),
  breakdown: z.record(z.string(), z.unknown()).optional(),
  invoice: z.unknown().optional(),
  trackingToken: z.string().nullable().optional(),
});

/** Live status lookup for one order; the key comes from the checkout response. */
export const OrderTrackingRequestSchema = z
  .object({
    orderNumber: z.string().trim().min(1).max(40),
    token: z.string().trim().min(20).max(100),
  })
  .strict();

export const OrderTrackingSchema = z.object({
  orderNumber: z.string(),
  status: OrderStatusEnum,
  updatedAt: z.string(),
});

export type OrderTrackingRequest = z.infer<typeof OrderTrackingRequestSchema>;
export type OrderTracking = z.infer<typeof OrderTrackingSchema>;
