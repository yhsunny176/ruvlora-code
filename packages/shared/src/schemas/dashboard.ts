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
  /** Distinct customers (people, not numbers) that ordered in the range. */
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
    /** Any order exists (trash excluded); false = first run. */
    hasOrders: z.boolean(),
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

// ---------------------------------------------------------------------------
// Inventory audit log (GET /admin/inventory/logs)
// ---------------------------------------------------------------------------

export const InventoryChangeTypeEnum = z.enum([
  'order_reserved',
  'order_cancelled_restock',
  'order_returned_restock',
  'order_edit_adjust',
  'manual_restock',
  'manual_adjustment',
  'damage_writeoff',
]);

/** Change types an admin records by hand; their reference is the admin. */
export const MANUAL_INVENTORY_CHANGE_TYPES = [
  'manual_restock',
  'manual_adjustment',
  'damage_writeoff',
] as const;

export const INVENTORY_CHANGE_LABELS: Record<z.infer<typeof InventoryChangeTypeEnum>, string> = {
  order_reserved: 'Order placed',
  order_cancelled_restock: 'Order cancelled',
  order_returned_restock: 'Order returned',
  order_edit_adjust: 'Order edited',
  manual_restock: 'Restock',
  manual_adjustment: 'Correction',
  damage_writeoff: 'Damaged / write-off',
};

export const AdminInventoryLogQuerySchema = z
  .object({
    variantId: z.uuid().optional(),
    changeType: InventoryChangeTypeEnum.optional(),
    search: z.string().trim().max(100).optional(),
    /** Inclusive Asia/Dhaka days. */
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(30),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: 'Start date must be on or before the end date',
    path: ['from'],
  });

export const InventoryLogReferenceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('order'), id: z.string(), orderNumber: z.string().nullable() }),
  z.object({ kind: z.literal('admin'), id: z.string(), name: z.string().nullable() }),
]);

export const AdminInventoryLogItemSchema = z.object({
  id: z.string(),
  variantId: z.string(),
  /** Usually an InventoryChangeTypeEnum value; kept open so old rows still show. */
  changeType: z.string(),
  quantityChange: z.number(),
  previousStock: z.number(),
  newStock: z.number(),
  note: z.string().nullable(),
  createdAt: z.string(),
  sku: z.string().nullable(),
  volumeMl: z.number().nullable(),
  productId: z.string().nullable(),
  productName: z.string().nullable(),
  reference: InventoryLogReferenceSchema.nullable(),
});

export const AdminInventoryLogListSchema = z.object({
  items: z.array(AdminInventoryLogItemSchema),
  /** For the current filters. */
  totals: z.object({
    entries: z.number(),
    unitsIn: z.number(),
    unitsOut: z.number(),
    manual: z.number(),
  }),
  meta: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
});

export type InventoryChangeType = z.infer<typeof InventoryChangeTypeEnum>;
export type AdminInventoryLogQuery = z.infer<typeof AdminInventoryLogQuerySchema>;
export type InventoryLogReference = z.infer<typeof InventoryLogReferenceSchema>;
export type AdminInventoryLogItem = z.infer<typeof AdminInventoryLogItemSchema>;
export type AdminInventoryLogList = z.infer<typeof AdminInventoryLogListSchema>;

/** Readable label for a change type, falling back to the raw value. */
export function inventoryChangeLabel(changeType: string): string {
  const parsed = InventoryChangeTypeEnum.safeParse(changeType);
  return parsed.success ? INVENTORY_CHANGE_LABELS[parsed.data] : changeType.replace(/_/g, ' ');
}

/** What a log row's reference id points at, from its change type. */
export function inventoryReferenceKind(changeType: string): 'order' | 'admin' | null {
  if (changeType.startsWith('order_')) return 'order';
  if ((MANUAL_INVENTORY_CHANGE_TYPES as readonly string[]).includes(changeType)) return 'admin';
  return null;
}
