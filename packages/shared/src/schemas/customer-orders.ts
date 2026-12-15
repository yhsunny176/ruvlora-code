import { z } from 'zod';
import { OrderStatusEnum } from './order';
import { InvoiceDataSchema } from '../invoice';

/** History note prefix for a cancel done by the customer from their account. */
export const CUSTOMER_CANCEL_NOTE = 'Cancelled by customer';

/** True for a status-history entry written by a customer's own cancel (no admin, fixed note). */
export function isCustomerCancelEntry(entry: {
  changedByAdminId: string | null;
  toStatus: string;
  note: string | null;
}): boolean {
  return (
    entry.changedByAdminId === null &&
    entry.toStatus === 'cancelled' &&
    (entry.note ?? '').startsWith(CUSTOMER_CANCEL_NOTE)
  );
}

/** Customers may cancel only until the team confirms the order by phone. */
export function customerCanCancelOrder(status: string): boolean {
  return status === 'pending';
}

/** Order numbers look like RL-20261209-AB12; anything else is rejected before a DB lookup. */
export const CustomerOrderNumberSchema = z
  .string()
  .trim()
  .regex(/^RL-\d{8}-[A-Z0-9]{3,10}$/, 'Order not found');

export const CustomerOrderCancelSchema = z
  .object({
    reason: z.string().trim().max(300, 'Please keep the reason under 300 characters.').optional(),
  })
  .strict();

/** First few lines of an order, for thumbnails in the order list. */
export const CustomerOrderPreviewItemSchema = z.object({
  productName: z.string(),
  variantLabel: z.string(),
  quantity: z.number().int(),
  image: z.string().nullable(),
});

export const CustomerOrderSummarySchema = z.object({
  orderNumber: z.string(),
  status: OrderStatusEnum,
  createdAt: z.string(),
  totalAmount: z.number(),
  itemCount: z.number().int(),
  canCancel: z.boolean(),
  /** Optional while web and API deploy separately. */
  previewItems: z.array(CustomerOrderPreviewItemSchema).optional(),
});

export const CustomerOrderItemSchema = z.object({
  productName: z.string(),
  variantLabel: z.string(),
  quantity: z.number().int(),
  unitPrice: z.number(),
  totalPrice: z.number(),
  /** Product's primary image (R2 key or URL); optional while web and API deploy separately. */
  image: z.string().nullable().optional(),
  /** Free gift added by the store (price 0). Optional while web and API deploy separately. */
  isGift: z.boolean().optional(),
});

export const CustomerOrderDetailSchema = CustomerOrderSummarySchema.extend({
  customerName: z.string(),
  customerPhone: z.string(),
  deliveryAddress: z.string(),
  deliveryCity: z.string(),
  deliveryDistrict: z.string().nullable(),
  subtotalAmount: z.number(),
  discountAmount: z.number(),
  deliveryCharge: z.number(),
  items: z.array(CustomerOrderItemSchema),
  /** Same invoice the admin prints (without the order note). Optional while web and API deploy separately. */
  invoice: InvoiceDataSchema.optional(),
});

export type CustomerOrderCancelInput = z.infer<typeof CustomerOrderCancelSchema>;
export type CustomerOrderSummary = z.infer<typeof CustomerOrderSummarySchema>;
export type CustomerOrderPreviewItem = z.infer<typeof CustomerOrderPreviewItemSchema>;
export type CustomerOrderItem = z.infer<typeof CustomerOrderItemSchema>;
export type CustomerOrderDetail = z.infer<typeof CustomerOrderDetailSchema>;
