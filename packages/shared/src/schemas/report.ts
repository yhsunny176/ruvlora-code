import { z } from 'zod';
import { OrderStatusEnum } from './order';
import { OrderSourceEnum, OrderStatusListQuerySchema } from './order-admin';

export const SalesReportGroupByEnum = z.enum(['day', 'product', 'brand', 'zone']);

/** Longest range the report accepts (days, inclusive). */
export const SALES_REPORT_MAX_DAYS = 366;

const dayCount = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

/** Calendar days are Asia/Dhaka days; orders are picked by when they were placed. */
export const SalesReportQuerySchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    groupBy: SalesReportGroupByEnum.default('day'),
  })
  .refine((query) => query.from <= query.to, {
    message: 'Start date must be on or before the end date',
    path: ['from'],
  })
  .refine((query) => dayCount(query.from, query.to) <= SALES_REPORT_MAX_DAYS, {
    message: `Pick a range of at most ${SALES_REPORT_MAX_DAYS} days`,
    path: ['to'],
  });

/**
 * Figures for one group (or the whole range). Revenue counts only delivered orders;
 * "booked" is confirmed + processing + shipped (not yet paid). RTO = returned / (delivered + returned).
 *
 * Order-level figures (totals, day, zone): revenue = order total - delivery charge (goods after
 * every discount; delivery charges are not revenue),
 * discount = coupon/manual order discount + product markdowns.
 * Item-level figures (product, brand): revenue = item price x quantity, discount = markdowns
 * only, orders = orders containing the product/brand.
 */
export const SalesReportMetricsSchema = z.object({
  deliveredOrders: z.number().int(),
  revenue: z.number(),
  units: z.number().int(),
  /** revenue / deliveredOrders; null when nothing was delivered. */
  averageOrderValue: z.number().nullable(),
  discount: z.number(),
  bookedOrders: z.number().int(),
  bookedRevenue: z.number(),
  returnedOrders: z.number().int(),
  /** 0..1; null when nothing was delivered or returned. */
  rtoRate: z.number().nullable(),
});

export const SalesReportRowSchema = SalesReportMetricsSchema.extend({
  /** Dhaka day (YYYY-MM-DD) or the product / brand / zone id ("none" when missing). */
  key: z.string(),
  label: z.string(),
});

export const SalesReportSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  groupBy: SalesReportGroupByEnum,
  totals: SalesReportMetricsSchema,
  /** Days in date order (every day in the range); other groups by revenue, highest first. */
  rows: z.array(SalesReportRowSchema),
});

export type SalesReportGroupBy = z.infer<typeof SalesReportGroupByEnum>;
export type SalesReportQuery = z.infer<typeof SalesReportQuerySchema>;
export type SalesReportMetrics = z.infer<typeof SalesReportMetricsSchema>;
export type SalesReportRow = z.infer<typeof SalesReportRowSchema>;
export type SalesReport = z.infer<typeof SalesReportSchema>;

// ---------------------------------------------------------------------------
// Order-level sales rows (GET /admin/reports/sales/orders)
// ---------------------------------------------------------------------------

/** Default "sales" view: every placed order except cancelled (owner decision 2026-12-05). */
export const SALES_DEFAULT_STATUSES: ReadonlyArray<z.infer<typeof OrderStatusEnum>> =
  OrderStatusEnum.options.filter((status) => status !== 'cancelled');

export const SALES_ORDERS_MAX_LIMIT = 100;

export const SalesOrdersQuerySchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    /** Omitted = SALES_DEFAULT_STATUSES. */
    status: OrderStatusListQuerySchema.optional(),
    source: OrderSourceEnum.optional(),
    zoneId: z.uuid().optional(),
    q: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((value) => (value ? value : undefined)),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(SALES_ORDERS_MAX_LIMIT).default(50),
  })
  .refine((query) => query.from <= query.to, {
    message: 'Start date must be on or before the end date',
    path: ['from'],
  })
  .refine((query) => dayCount(query.from, query.to) <= SALES_REPORT_MAX_DAYS, {
    message: `Pick a range of at most ${SALES_REPORT_MAX_DAYS} days`,
    path: ['to'],
  });

export const SalesOrderLineSchema = z.object({
  productName: z.string(),
  /** "100 ml · Tester"; null on old orders. */
  variantLabel: z.string().nullable(),
  volumeMl: z.number().int(),
  sku: z.string(),
  quantity: z.number().int(),
  unitPrice: z.number(),
  /** Price before a product markdown; null when unknown (old orders). */
  originalUnitPrice: z.number().nullable(),
  lineTotal: z.number(),
});

export const SalesOrderRowSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  createdAt: z.string(),
  customerName: z.string(),
  customerPhone: z.string(),
  district: z.string().nullable(),
  zoneName: z.string().nullable(),
  items: z.array(SalesOrderLineSchema),
  units: z.number().int(),
  /** Goods at the prices charged (after markdowns). */
  subtotal: z.number(),
  couponCode: z.string().nullable(),
  /** Coupon or manual discount on the order. */
  orderDiscount: z.number(),
  /** Product markdowns: (original - charged) x qty. */
  markdownDiscount: z.number(),
  deliveryCharge: z.number(),
  total: z.number(),
  status: OrderStatusEnum,
  source: OrderSourceEnum,
});

export const SalesOrdersTotalsSchema = z.object({
  orders: z.number().int(),
  units: z.number().int(),
  subtotal: z.number(),
  orderDiscount: z.number(),
  markdownDiscount: z.number(),
  deliveryCharge: z.number(),
  total: z.number(),
});

export const SalesOrdersReportSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  statuses: z.array(OrderStatusEnum),
  items: z.array(SalesOrderRowSchema),
  /** Every order matching the filters, not just this page. */
  totals: SalesOrdersTotalsSchema,
  /** Orders per status in the period with the other filters (ignores the status filter). */
  statusCounts: z.record(OrderStatusEnum, z.number().int()),
  /** Sum of order totals per status, same scope as statusCounts. */
  statusAmounts: z.record(OrderStatusEnum, z.number()),
  meta: z.object({
    page: z.number().int(),
    limit: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  }),
});

export type SalesOrdersQuery = z.infer<typeof SalesOrdersQuerySchema>;
export type SalesOrderLine = z.infer<typeof SalesOrderLineSchema>;
export type SalesOrderRow = z.infer<typeof SalesOrderRowSchema>;
export type SalesOrdersTotals = z.infer<typeof SalesOrdersTotalsSchema>;
export type SalesOrdersReport = z.infer<typeof SalesOrdersReportSchema>;
