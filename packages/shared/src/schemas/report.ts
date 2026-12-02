import { z } from 'zod';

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
 * "booked" is confirmed + shipped (not yet paid). RTO rate = returned / (delivered + returned).
 *
 * Order-level figures (totals, day, zone): revenue = order total (goods - discount + delivery),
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
