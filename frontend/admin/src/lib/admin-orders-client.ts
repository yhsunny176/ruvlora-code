import {
  AdminCustomerLookupSchema,
  AdminManualOrderResultSchema,
  AdminVariantSearchResponseSchema,
  type AdminCustomerLookup,
  type AdminManualOrderInput,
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
}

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

export async function updateAdminOrderStatus(
  id: string,
  input: { status: OrderStatus; note: string },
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
  variants: (q: string) => ['admin-orders', 'lookup', 'variants', q] as const,
};

/** Saved customer, past orders and blocklist status for a phone (01XXXXXXXXX). */
export async function lookupOrderCustomer(phone: string): Promise<AdminCustomerLookup> {
  const data = await adminApiFetch<unknown>(
    `/admin/orders/lookup/customer?phone=${encodeURIComponent(phone)}`,
  );
  return parseOrThrow(AdminCustomerLookupSchema, data, 'the customer lookup');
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
