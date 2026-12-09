import {
  AdminOrderBulkResultSchema,
  type AdminOrderBulkResult,
  AdminCustomerLookupSchema,
  AdminCustomerSearchResponseSchema,
  AdminManualOrderResultSchema,
  AdminVariantSearchResponseSchema,
  type AdminCustomerLookup,
  type AdminManualOrderInput,
  type AdminOrderEditDetailsInput,
  type AdminOrderEditItemsInput,
  type AdminManualOrderResult,
  type AdminVariantSearchItem,
  AdminOrderDetailSchema,
  AdminOrderListResponseSchema,
  type AdminOrderDetail,
  type AdminOrderListResponse,
  type AdminOrderNotes,
  type AdminOrderSort,
  type OrderSource,
  type OrderStatus,
  type AdminCustomerSuggestion,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

/** Thrown when the API answers with data the admin cannot safely show. */
export class AdminOrdersDataError extends Error {
  constructor(what: string, issues: string) {
    super(`The server sent ${what} in an unexpected format. ${issues}`.trim());
    this.name = 'AdminOrdersDataError';
  }
}

function parseOrThrow<T>(
  schema: {
    safeParse: (
      value: unknown,
    ) =>
      | { success: true; data: T }
      | { success: false; error: { issues: Array<{ path: PropertyKey[]; message: string }> } };
  },
  value: unknown,
  what: string,
): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const first = result.error.issues[0];
  throw new AdminOrdersDataError(
    what,
    first ? `(${first.path.map(String).join('.') || 'root'}: ${first.message})` : '',
  );
}

/** Admin order list filters as the page keeps them (all optional, like the URL). */
export interface AdminOrderListParams {
  q?: string | undefined;
  status?: readonly OrderStatus[] | undefined;
  from?: string | undefined;
  to?: string | undefined;
  zoneId?: string | undefined;
  source?: OrderSource | undefined;
  page?: number | undefined;
  limit?: number | undefined;
  sort?: AdminOrderSort | undefined;
  /** `trash` lists orders in the trash. */
  view?: 'active' | 'trash' | undefined;
  risk?: OrderRiskFilter | undefined;
}

/** Courier-history risk filter; `unchecked` = no finished check yet. */
export const ORDER_RISK_FILTERS = ['high', 'medium', 'safe', 'new', 'unchecked'] as const;
export type OrderRiskFilter = (typeof ORDER_RISK_FILTERS)[number];

export function buildOrderListSearch(params: AdminOrderListParams): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.status?.length) qs.set('status', params.status.join(','));
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.zoneId) qs.set('zoneId', params.zoneId);
  if (params.source) qs.set('source', params.source);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.sort && params.sort !== 'newest') qs.set('sort', params.sort);
  if (params.view === 'trash') qs.set('view', 'trash');
  if (params.risk) qs.set('risk', params.risk);
  const search = qs.toString();
  return search ? `?${search}` : '';
}

export const adminOrderKeys = {
  all: ['admin-orders'] as const,
  list: (params: AdminOrderListParams) => ['admin-orders', 'list', params] as const,
  detail: (id: string) => ['admin-orders', 'detail', id] as const,
};

export async function listAdminOrders(
  params: AdminOrderListParams = {},
): Promise<AdminOrderListResponse> {
  const data = await adminApiFetch<unknown>(`/admin/orders${buildOrderListSearch(params)}`);
  return parseOrThrow(AdminOrderListResponseSchema, data, 'the order list');
}

export async function getAdminOrder(id: string): Promise<AdminOrderDetail> {
  const data = await adminApiFetch<unknown>(`/admin/orders/${encodeURIComponent(id)}`);
  return parseOrThrow(AdminOrderDetailSchema, data, 'this order');
}

export interface AdminOrderTransitionResult {
  orderId: string;
  orderNumber: string;
  fromStatus: OrderStatus;
  toStatus: OrderStatus;
  restockedItemsCount: number;
}

/** `note` may be left out for routine changes (the API writes "Marked as …"). */
export async function updateAdminOrderStatus(
  id: string,
  input: { status: OrderStatus; note?: string | undefined },
): Promise<AdminOrderTransitionResult> {
  return adminApiFetch<AdminOrderTransitionResult>(
    `/admin/orders/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export async function updateAdminOrderNotes(
  id: string,
  notes: AdminOrderNotes,
): Promise<{ id: string; adminNotes: string | null; courierNotes: string | null }> {
  return adminApiFetch(`/admin/orders/${encodeURIComponent(id)}/notes`, {
    method: 'PATCH',
    body: JSON.stringify(notes),
  });
}

export interface AdminDeliveryZoneOption {
  id: string;
  name: string;
  /** Numeric string from the API, e.g. "80.00". */
  charge: string;
  isActive: boolean;
}

/** All delivery zones (incl. inactive, so old orders stay filterable). */
export async function listAdminDeliveryZones(): Promise<AdminDeliveryZoneOption[]> {
  return adminApiFetch<AdminDeliveryZoneOption[]>('/settings/admin/delivery-zones');
}

export const manualOrderKeys = {
  customer: (phone: string) => ['admin-orders', 'lookup', 'customer', phone] as const,
  customers: (q: string) => ['admin-orders', 'lookup', 'customers', q] as const,
  variants: (q: string) => ['admin-orders', 'lookup', 'variants', q] as const,
};

/** Saved customer, past orders and blocklist status for a phone (01XXXXXXXXX). */
export async function lookupOrderCustomer(phone: string): Promise<AdminCustomerLookup> {
  const data = await adminApiFetch<unknown>(
    `/admin/orders/lookup/customer?phone=${encodeURIComponent(phone)}`,
  );
  return parseOrThrow(AdminCustomerLookupSchema, data, 'the customer lookup');
}

/** Past customers whose phone contains 4+ typed digits or whose name contains 2+ letters. */
export async function searchOrderCustomers(q: string): Promise<AdminCustomerSuggestion[]> {
  const data = await adminApiFetch<unknown>(
    `/admin/orders/lookup/customers?q=${encodeURIComponent(q)}`,
  );
  return parseOrThrow(AdminCustomerSearchResponseSchema, data, 'the customer search').items;
}

/** Variants matching a product, brand or SKU search (at least 2 characters). */
export async function searchOrderVariants(q: string): Promise<AdminVariantSearchItem[]> {
  const data = await adminApiFetch<unknown>(
    `/admin/orders/lookup/variants?q=${encodeURIComponent(q)}`,
  );
  return parseOrThrow(AdminVariantSearchResponseSchema, data, 'the product search').items;
}

export async function createManualOrder(
  payload: AdminManualOrderInput,
): Promise<AdminManualOrderResult> {
  const data = await adminApiFetch<unknown>('/admin/orders/manual', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return parseOrThrow(AdminManualOrderResultSchema, data, 'the new order');
}

const postIds = async (path: string, ids: readonly string[], what: string) => {
  const data = await adminApiFetch<unknown>(path, {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
  return parseOrThrow(AdminOrderBulkResultSchema, data, what);
};

/** Move to trash; active orders are cancelled and their stock returned. */
export function trashAdminOrders(ids: readonly string[]): Promise<AdminOrderBulkResult> {
  return postIds('/admin/orders/trash', ids, 'the trash result');
}

/** Move several orders to one status; orders that cannot change come back in `skipped`. */
export async function bulkUpdateAdminOrderStatus(input: {
  ids: readonly string[];
  status: OrderStatus;
  note?: string | undefined;
}): Promise<AdminOrderBulkResult> {
  const data = await adminApiFetch<unknown>('/admin/orders/status', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return parseOrThrow(AdminOrderBulkResultSchema, data, 'the status change result');
}

export function restoreAdminOrders(ids: readonly string[]): Promise<AdminOrderBulkResult> {
  return postIds('/admin/orders/restore', ids, 'the restore result');
}

/** Only works for orders already in the trash. */
export function deleteAdminOrdersPermanently(
  ids: readonly string[],
): Promise<AdminOrderBulkResult> {
  return postIds('/admin/orders/delete-permanently', ids, 'the delete result');
}

export async function emptyAdminOrderTrash(): Promise<{ deleted: number }> {
  return adminApiFetch<{ deleted: number }>('/admin/orders/trash/empty', { method: 'POST' });
}

/** Current stock and prices for specific variants (to prefill an order edit). */
export async function getOrderVariantsByIds(
  ids: readonly string[],
): Promise<AdminVariantSearchItem[]> {
  if (ids.length === 0) return [];
  const data = await adminApiFetch<unknown>(
    `/admin/orders/lookup/variants?ids=${ids.map(encodeURIComponent).join(',')}`,
  );
  return parseOrThrow(AdminVariantSearchResponseSchema, data, 'the order products').items;
}

/** Customer, delivery and notes; send only changed fields. */
export async function editAdminOrderDetails(
  id: string,
  details: AdminOrderEditDetailsInput,
): Promise<{ orderId: string; changed: string[] }> {
  return adminApiFetch(`/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(details),
  });
}

/** Products, extra discount and delivery charge (Pending/Confirmed/Processing only). */
export async function editAdminOrderItems(
  id: string,
  items: AdminOrderEditItemsInput,
): Promise<{ orderId: string; totalAmount: number }> {
  return adminApiFetch(`/admin/orders/${encodeURIComponent(id)}/items`, {
    method: 'PUT',
    body: JSON.stringify(items),
  });
}
