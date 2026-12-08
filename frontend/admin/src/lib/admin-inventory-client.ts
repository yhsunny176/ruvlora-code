import {
  AdminInventoryListSchema,
  AdminInventoryLogListSchema,
  InventoryChangeTypeEnum,
  type AdminInventoryList,
  type AdminInventoryLogList,
  type InventoryChangeType,
  type InventoryStockFilter,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

/** Manual change types an admin can record (order-driven types are written by the API). */
export type ManualChangeType = 'manual_restock' | 'manual_adjustment' | 'damage_writeoff';

export const MANUAL_CHANGE_LABELS: Record<ManualChangeType, string> = {
  manual_restock: 'Restock',
  manual_adjustment: 'Correction',
  damage_writeoff: 'Damaged / write-off',
};

export interface InventoryListParams {
  stock: InventoryStockFilter;
  search?: string | undefined;
  page: number;
  limit: number;
}

export function buildInventorySearch(params: InventoryListParams): string {
  const query = new URLSearchParams({ stock: params.stock });
  const search = params.search?.trim();
  if (search) query.set('search', search);
  query.set('page', String(params.page));
  query.set('limit', String(params.limit));
  return `?${query.toString()}`;
}

export class AdminInventoryDataError extends Error {
  constructor(what: string, detail: string) {
    super(`The server sent ${what} in an unexpected format. ${detail}`.trim());
    this.name = 'AdminInventoryDataError';
  }
}

export async function listInventory(params: InventoryListParams): Promise<AdminInventoryList> {
  const data = await adminApiFetch<unknown>(`/admin/inventory${buildInventorySearch(params)}`);
  const parsed = AdminInventoryListSchema.safeParse(data);
  if (parsed.success) return parsed.data;
  const first = parsed.error.issues[0];
  throw new AdminInventoryDataError(
    'the stock list',
    first ? `(${first.path.map(String).join('.') || 'root'}: ${first.message})` : '',
  );
}

export interface AdjustInventoryInput {
  variantId: string;
  quantityChange: number;
  changeType: ManualChangeType;
  note: string;
}

export interface AdjustInventoryResult {
  variantId: string;
  sku: string;
  previousStock: number;
  newStock: number;
  logId?: string;
}

/** Owner/manager only (the API refuses staff). */
export async function adjustInventory(input: AdjustInventoryInput): Promise<AdjustInventoryResult> {
  return adminApiFetch<AdjustInventoryResult>('/admin/inventory/adjust', {
    method: 'POST',
    body: JSON.stringify({ ...input, note: input.note.trim() }),
  });
}

export type AdjustDirection = 'add' | 'remove';

export interface AdjustmentDraft {
  currentStock: number;
  changeType: ManualChangeType;
  /** Only used for a correction; restock always adds, write-off always removes. */
  direction: AdjustDirection;
  quantity: string;
  note: string;
}

export type AdjustmentPlan =
  | { ok: true; quantityChange: number; newStock: number }
  | { ok: false; field: 'quantity' | 'note'; message: string };

export const NOTE_MIN_LENGTH = 2;
export const NOTE_MAX_LENGTH = 500;

/** Direction a change type forces, or null when the admin chooses. */
export function forcedDirection(changeType: ManualChangeType): AdjustDirection | null {
  if (changeType === 'manual_restock') return 'add';
  if (changeType === 'damage_writeoff') return 'remove';
  return null;
}

/** Validates the dialog and works out the signed change and resulting stock. */
export function planAdjustment(draft: AdjustmentDraft): AdjustmentPlan {
  const text = draft.quantity.trim();
  const quantity = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    return { ok: false, field: 'quantity', message: 'Enter a whole number of units (1 or more).' };
  }

  const direction = forcedDirection(draft.changeType) ?? draft.direction;
  const quantityChange = direction === 'add' ? quantity : -quantity;
  const newStock = draft.currentStock + quantityChange;
  if (newStock < 0) {
    return { ok: false, field: 'quantity', message: `Only ${draft.currentStock} in stock.` };
  }

  const note = draft.note.trim();
  if (note.length < NOTE_MIN_LENGTH) {
    return { ok: false, field: 'note', message: 'Add a short note explaining the change.' };
  }
  if (note.length > NOTE_MAX_LENGTH) {
    return {
      ok: false,
      field: 'note',
      message: `Keep the note under ${NOTE_MAX_LENGTH} characters.`,
    };
  }

  return { ok: true, quantityChange, newStock };
}

// ---------------------------------------------------------------------------
// Stock history (audit log)
// ---------------------------------------------------------------------------

export interface InventoryLogParams {
  variantId?: string | undefined;
  changeType?: InventoryChangeType | undefined;
  search?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
  page: number;
  limit: number;
}

/** URL filters of the Stock History page (page number stays in component state). */
export type InventoryLogFilters = Omit<InventoryLogParams, 'page' | 'limit'>;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads the filters from the URL, dropping anything invalid. */
export function parseInventoryLogUrl(params: URLSearchParams): InventoryLogFilters {
  const type = InventoryChangeTypeEnum.safeParse(params.get('type'));
  const variantId = params.get('variantId') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const search = params.get('q')?.trim() ?? '';
  const validFrom = ISO_DAY.test(from) ? from : undefined;
  const validTo = ISO_DAY.test(to) ? to : undefined;
  const swapped = validFrom && validTo && validFrom > validTo;
  return {
    variantId: UUID.test(variantId) ? variantId : undefined,
    changeType: type.success ? type.data : undefined,
    search: search || undefined,
    from: swapped ? validTo : validFrom,
    to: swapped ? validFrom : validTo,
  };
}

/** `/inventory/logs?...` for a set of filters. */
export function inventoryLogHref(filters: InventoryLogFilters): string {
  const query = new URLSearchParams();
  if (filters.variantId) query.set('variantId', filters.variantId);
  if (filters.changeType) query.set('type', filters.changeType);
  if (filters.search?.trim()) query.set('q', filters.search.trim());
  if (filters.from) query.set('from', filters.from);
  if (filters.to) query.set('to', filters.to);
  const text = query.toString();
  return text ? `/inventory/logs?${text}` : '/inventory/logs';
}

export function buildInventoryLogSearch(params: InventoryLogParams): string {
  const query = new URLSearchParams();
  if (params.variantId) query.set('variantId', params.variantId);
  if (params.changeType) query.set('changeType', params.changeType);
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  query.set('page', String(params.page));
  query.set('limit', String(params.limit));
  return `?${query.toString()}`;
}

export async function listInventoryLogs(
  params: InventoryLogParams,
): Promise<AdminInventoryLogList> {
  const data = await adminApiFetch<unknown>(
    `/admin/inventory/logs${buildInventoryLogSearch(params)}`,
  );
  const parsed = AdminInventoryLogListSchema.safeParse(data);
  if (parsed.success) return parsed.data;
  const first = parsed.error.issues[0];
  throw new AdminInventoryDataError(
    'the stock history',
    first ? `(${first.path.map(String).join('.') || 'root'}: ${first.message})` : '',
  );
}
