import {
  AdminBlockedEntitySchema,
  AdminCustomerCreateSchema,
  AdminCustomerDetailSchema,
  AdminCustomerListResponseSchema,
  AdminCustomerSegmentEnum,
  AdminCustomerSortEnum,
  AdminCustomerStatsSchema,
  type AdminBlockedEntity,
  type AdminCustomerCreate,
  type AdminCustomerDetail,
  type AdminCustomerListItem,
  type AdminCustomerListResponse,
  type AdminCustomerSegment,
  type AdminCustomerSort,
  type AdminCustomerStats,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

// ---------------------------------------------------------------------------
// URL <-> filters
// ---------------------------------------------------------------------------

export interface AdminCustomerListParams {
  q?: string | undefined;
  segment?: AdminCustomerSegment | undefined;
  sort?: AdminCustomerSort | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export const CUSTOMER_TABS: ReadonlyArray<{ id: AdminCustomerSegment; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'repeat', label: 'Repeat' },
  { id: 'risky', label: 'Returns / Cancels' },
  { id: 'blocked', label: 'Blocked' },
];

export const CUSTOMER_SORTS: ReadonlyArray<{ id: AdminCustomerSort; label: string }> = [
  { id: 'recent', label: 'Latest order' },
  { id: 'orders', label: 'Most orders' },
  { id: 'spent', label: 'Most spent' },
];

export function parseCustomerListUrl(search: URLSearchParams): AdminCustomerListParams {
  const result: AdminCustomerListParams = {};
  const q = search.get('q')?.trim();
  if (q) result.q = q.slice(0, 100);
  const segment = AdminCustomerSegmentEnum.safeParse(search.get('segment'));
  if (segment.success && segment.data !== 'all') result.segment = segment.data;
  const sort = AdminCustomerSortEnum.safeParse(search.get('sort'));
  if (sort.success && sort.data !== 'recent') result.sort = sort.data;
  const page = Number(search.get('page'));
  if (Number.isInteger(page) && page > 1) result.page = page;
  return result;
}

export function buildCustomerListSearch(params: AdminCustomerListParams): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.segment && params.segment !== 'all') qs.set('segment', params.segment);
  if (params.sort && params.sort !== 'recent') qs.set('sort', params.sort);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const search = qs.toString();
  return search ? `?${search}` : '';
}

/** Admin URL for the directory (page size is not part of the URL). */
export function customerListHref(params: AdminCustomerListParams): string {
  const { limit: _limit, ...rest } = params;
  return `/customers${buildCustomerListSearch(rest)}`;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminCustomerKeys = {
  all: ['admin-customers'] as const,
  list: (params: AdminCustomerListParams) => ['admin-customers', 'list', params] as const,
  stats: ['admin-customers', 'stats'] as const,
  detail: (id: string) => ['admin-customers', 'detail', id] as const,
};

function parseOrThrow<T>(
  schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } },
  value: unknown,
  what: string,
): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new Error(`The server sent ${what} in an unexpected format.`);
}

export async function listAdminCustomers(
  params: AdminCustomerListParams = {},
): Promise<AdminCustomerListResponse> {
  const data = await adminApiFetch<unknown>(`/admin/customers${buildCustomerListSearch(params)}`);
  return parseOrThrow(AdminCustomerListResponseSchema, data, 'the customer list');
}

export async function getAdminCustomerStats(): Promise<AdminCustomerStats> {
  const data = await adminApiFetch<unknown>('/admin/customers/stats');
  return parseOrThrow(AdminCustomerStatsSchema, data, 'the customer counts');
}

export async function getAdminCustomer(id: string): Promise<AdminCustomerDetail> {
  const data = await adminApiFetch<unknown>(`/admin/customers/${encodeURIComponent(id)}`);
  return parseOrThrow(AdminCustomerDetailSchema, data, 'this customer');
}

export async function blockAdminCustomer(id: string, reason: string): Promise<AdminBlockedEntity> {
  const data = await adminApiFetch<unknown>(`/admin/customers/${encodeURIComponent(id)}/block`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  return parseOrThrow(AdminBlockedEntitySchema, data, 'the blocklist entry');
}

export async function unblockAdminCustomer(id: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/customers/${encodeURIComponent(id)}/unblock`, {
    method: 'POST',
  });
}

export async function createAdminCustomer(input: AdminCustomerCreate): Promise<{ id: string }> {
  const data = await adminApiFetch<{ id: string }>('/admin/customers', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return { id: data.id };
}

export async function deleteAdminCustomer(id: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/customers/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Add-customer form
// ---------------------------------------------------------------------------

export interface CustomerFormValues {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
}

export type CustomerFormField = keyof CustomerFormValues;

export const emptyCustomerForm = (): CustomerFormValues => ({
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
});

export type CustomerFormResult =
  | { ok: true; input: AdminCustomerCreate }
  | { ok: false; errors: Partial<Record<CustomerFormField, string>> };

/** Validates with the API's own schema; one message per field. */
export function customerFormToInput(values: CustomerFormValues): CustomerFormResult {
  const parsed = AdminCustomerCreateSchema.safeParse(values);
  if (parsed.success) return { ok: true, input: parsed.data };
  const errors: Partial<Record<CustomerFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as CustomerFormField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors };
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export type CustomerOutcomeTone = 'none' | 'good' | 'watch' | 'risky';

/**
 * How the customer's finished orders went: `risky` when 40%+ came back (cancelled or
 * returned), `watch` when some did, `good` when none did.
 */
export function customerOutcomeTone(customer: AdminCustomerListItem): CustomerOutcomeTone {
  const { delivered, cancelled, returned } = customer.orders;
  const back = cancelled + returned;
  const finished = delivered + back;
  if (finished === 0) return 'none';
  if (back === 0) return 'good';
  return back / finished >= 0.4 ? 'risky' : 'watch';
}

export const BLOCK_REASON_MAX = 500;

export function validateBlockReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (!trimmed) return 'Give a reason for blocking.';
  if (trimmed.length > BLOCK_REASON_MAX) return 'Keep the reason under 500 characters.';
  return null;
}
