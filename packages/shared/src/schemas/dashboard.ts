import { z } from 'zod';
import { OrderStatusEnum } from './order';

// ---------------------------------------------------------------------------
// Inventory stock list (GET /admin/inventory)
// ---------------------------------------------------------------------------

/** in = above its threshold, low = 1..threshold, out = 0 or less. */
export const StockLevelEnum = z.enum(['in', 'low', 'out']);

/** `attention` (default) = low + out. */
export const InventoryStockFilterEnum = z.enum(['attention', 'low', 'out', 'in', 'all']);

export const AdminInventoryQuerySchema = z.object({
  stock: InventoryStockFilterEnum.default('attention'),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const AdminInventoryItemSchema = z.object({
  variantId: z.string(),
  sku: z.string(),
  volumeMl: z.number(),
  stockQuantity: z.number(),
  lowStockThreshold: z.number(),
  level: StockLevelEnum,
  isActive: z.boolean(),
  productId: z.string(),
  productName: z.string(),
  productSlug: z.string(),
  brandName: z.string().nullable(),
  imageUrl: z.string().nullable(),
});

export const AdminInventoryListSchema = z.object({
  items: z.array(AdminInventoryItemSchema),
  counts: z.object({ all: z.number(), low: z.number(), out: z.number() }),
  meta: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
});

// ---------------------------------------------------------------------------
// Dashboard summary (GET /admin/dashboard/summary)
// ---------------------------------------------------------------------------

/** Asia/Dhaka calendar days, today included. */
export const DashboardRangeEnum = z.enum(['today', 'yesterday', '7d', '10d', '30d', '90d']);

export const DASHBOARD_RANGE_LABELS: Record<z.infer<typeof DashboardRangeEnum>, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '10d': 'Last 10 Days',
  '30d': 'Last 30 Days',
  '90d': 'Last 90 Days',
};

export const DashboardSummaryQuerySchema = z.object({
  range: DashboardRangeEnum.default('today'),
});

const RankedRowSchema = z.object({ id: z.string(), name: z.string(), units: z.number() });

export const DashboardLowStockItemSchema = z.object({
  variantId: z.string(),
  sku: z.string(),
  productName: z.string(),
  volumeMl: z.number(),
  stockQuantity: z.number(),
  lowStockThreshold: z.number(),
  level: StockLevelEnum,
});

export const DashboardSummarySchema = z.object({
  range: DashboardRangeEnum,
  /** Inclusive Dhaka dates (YYYY-MM-DD). */
  from: z.string(),
  to: z.string(),
  /** Orders placed in the range (trash excluded), by current status. */
  orders: z.number(),
  statusCounts: z.record(OrderStatusEnum, z.number()),
  /** Distinct customer phones that ordered in the range. */
  customers: z.number(),
  /** cancelled / orders, null when no orders. */
  cancelRate: z.number().nullable(),
  /** returned / (delivered + returned), null when neither. */
  returnRate: z.number().nullable(),
  /** Delivered order totals (BDT). Owner/manager only; absent for staff. */
  revenue: z.number().optional(),
  /** Right-now work, not limited by range. */
  actions: z.object({
    pending: z.number(),
    oldestPendingAt: z.string().nullable(),
    awaitingShipment: z.number(),
    lowStock: z.number(),
    outOfStock: z.number(),
  }),
  /** Units sold in the range (cancelled/returned excluded), top 5. */
  topProducts: z.array(RankedRowSchema),
  topBrands: z.array(RankedRowSchema),
  /** Lowest stock first, top 5 of low + out. */
  lowStock: z.array(DashboardLowStockItemSchema),
});

export type StockLevel = z.infer<typeof StockLevelEnum>;
export type InventoryStockFilter = z.infer<typeof InventoryStockFilterEnum>;
export type AdminInventoryQuery = z.infer<typeof AdminInventoryQuerySchema>;
export type AdminInventoryItem = z.infer<typeof AdminInventoryItemSchema>;
export type AdminInventoryList = z.infer<typeof AdminInventoryListSchema>;
export type DashboardRange = z.infer<typeof DashboardRangeEnum>;
export type DashboardSummaryQuery = z.infer<typeof DashboardSummaryQuerySchema>;
export type DashboardLowStockItem = z.infer<typeof DashboardLowStockItemSchema>;
export type DashboardSummary = z.infer<typeof DashboardSummarySchema>;

/** Stock level for a variant. */
export function stockLevel(stockQuantity: number, lowStockThreshold: number): StockLevel {
  if (stockQuantity <= 0) return 'out';
  if (stockQuantity <= lowStockThreshold) return 'low';
  return 'in';
}

const DAY_MS = 86_400_000;
const DHAKA_OFFSET_MS = 6 * 3_600_000;

function dhakaDate(instant: Date): string {
  return new Date(instant.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** Inclusive Dhaka dates for a dashboard range, relative to `now`. */
export function dashboardRangeDates(
  range: DashboardRange,
  now: Date = new Date(),
): { from: string; to: string } {
  const today = dhakaDate(now);
  const shift = (days: number) => dhakaDate(new Date(now.getTime() - days * DAY_MS));
  switch (range) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday':
      return { from: shift(1), to: shift(1) };
    case '7d':
      return { from: shift(6), to: today };
    case '10d':
      return { from: shift(9), to: today };
    case '30d':
      return { from: shift(29), to: today };
    case '90d':
      return { from: shift(89), to: today };
  }
}
