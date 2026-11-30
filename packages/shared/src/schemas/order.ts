import { z } from 'zod';

export const OrderStatusEnum = z.enum([
  'pending',
  'confirmed',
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
  items: z.array(OrderItemDtoSchema).min(1, 'Order must contain at least one item'),
  turnstileToken: z.string().min(10, 'Security verification token required'),
});

export const UpdateOrderStatusDtoSchema = z.object({
  status: OrderStatusEnum,
  note: z.string().min(2, 'Reason or note required for status transition').max(500),
  courierNotes: z.string().max(500).optional().nullable(),
});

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
