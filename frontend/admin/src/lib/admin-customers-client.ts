import {
  AdminCustomerAddressInputSchema,
  AdminCustomerCreateSchema,
  AdminCustomerDetailSchema,
  AdminCustomerListResponseSchema,
  AdminCustomerSegmentEnum,
  AdminCustomerSortEnum,
  AdminCustomerStatsSchema,
  type AdminCustomerAddress,
  type AdminCustomerAddressInput,
  type AdminCustomerCreate,
  type AdminCustomerDetail,
  type AdminCustomerListItem,
  type AdminCustomerListResponse,
  type AdminCustomerSegment,
  type AdminCustomerSort,
  type AdminCustomerPhoneInput,
  type AdminCustomerPhoneUpdate,
  type AdminCustomerStats,
  type AdminCustomerUpdate,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';
import { formatListDate, type ProductExportRow } from './product-list-format';

// ---------------------------------------------------------------------------
// URL <-> filters
// ---------------------------------------------------------------------------

export type JoinedPeriod = 'day' | 'month' | 'year';

export const JOINED_PERIODS: ReadonlyArray<{ id: JoinedPeriod; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

const JOINED_PATTERN: Record<JoinedPeriod, RegExp> = {
  day: /^\d{4}-\d{2}-\d{2}$/,
  month: /^\d{4}-\d{2}$/,
  year: /^\d{4}$/,
};

/** Inclusive calendar days for a joined day (`YYYY-MM-DD`), month (`YYYY-MM`) or year (`YYYY`). */
export function joinedRange(period: JoinedPeriod, on: string): { from: string; to: string } | null {
  if (!JOINED_PATTERN[period].test(on)) return null;
  const [y = 0, m = 1, d = 1] = on.split('-').map(Number);
  const real = new Date(Date.UTC(y, m - 1, d));
  if (real.getUTCFullYear() !== y || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) {
    return null;
  }
  const day = (date: Date) => date.toISOString().slice(0, 10);
  if (period === 'day') return { from: on, to: on };
  if (period === 'month') return { from: `${on}-01`, to: day(new Date(Date.UTC(y, m, 0))) };
  return { from: `${on}-01-01`, to: `${on}-12-31` };
}

export interface AdminCustomerListParams {
  q?: string | undefined;
  segment?: AdminCustomerSegment | undefined;
  sort?: AdminCustomerSort | undefined;
  /** Joined-date filter; both or neither. */
  period?: JoinedPeriod | undefined;
  on?: string | undefined;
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
  const period = search.get('period') as JoinedPeriod | null;
  const on = search.get('on') ?? '';
  if (period && period in JOINED_PATTERN && joinedRange(period, on)) {
    result.period = period;
    result.on = on;
  }
  const page = Number(search.get('page'));
  if (Number.isInteger(page) && page > 1) result.page = page;
  return result;
}

export function buildCustomerListSearch(params: AdminCustomerListParams): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.segment && params.segment !== 'all') qs.set('segment', params.segment);
  if (params.sort && params.sort !== 'recent') qs.set('sort', params.sort);
  if (params.period && params.on) {
    qs.set('period', params.period);
    qs.set('on', params.on);
  }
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

/** API query: the joined period goes out as an inclusive `from`/`to` day range. */
export function customerApiSearch(params: AdminCustomerListParams): string {
  const { period, on, ...rest } = params;
  const qs = new URLSearchParams(buildCustomerListSearch(rest));
  const range = period && on ? joinedRange(period, on) : null;
  if (range) {
    qs.set('from', range.from);
    qs.set('to', range.to);
  }
  const search = qs.toString();
  return search ? `?${search}` : '';
}

export async function listAdminCustomers(
  params: AdminCustomerListParams = {},
): Promise<AdminCustomerListResponse> {
  const data = await adminApiFetch<unknown>(`/admin/customers${customerApiSearch(params)}`);
  return parseOrThrow(AdminCustomerListResponseSchema, data, 'the customer list');
}

/** Every customer matching the filters (100 per request), for export. */
export async function listAllAdminCustomers(
  params: AdminCustomerListParams,
): Promise<AdminCustomerListItem[]> {
  const all: AdminCustomerListItem[] = [];
  for (let page = 1; ; page += 1) {
    const res = await listAdminCustomers({ ...params, page, limit: 100 });
    all.push(...res.items);
    if (res.items.length === 0 || page * res.limit >= res.total) return all;
  }
}

export function toCustomerExportRows(items: readonly AdminCustomerListItem[]): ProductExportRow[] {
  return items.map((c) => ({
    Name: c.name,
    Phone: c.phone,
    Email: c.email ?? '',
    District: c.district ?? '',
    Orders: c.orders.total,
    Delivered: c.orders.delivered,
    Open: c.orders.open,
    Cancelled: c.orders.cancelled,
    Returned: c.orders.returned,
    'Total Spent (BDT)': c.totalSpent,
    'Last Order': c.lastOrderAt ? formatListDate(c.lastOrderAt) : '',
    Joined: formatListDate(c.createdAt),
    Status: c.isBlocked ? 'Blocked' : 'Active',
  }));
}

export async function getAdminCustomerStats(): Promise<AdminCustomerStats> {
  const data = await adminApiFetch<unknown>('/admin/customers/stats');
  return parseOrThrow(AdminCustomerStatsSchema, data, 'the customer counts');
}

export async function getAdminCustomer(id: string): Promise<AdminCustomerDetail> {
  const data = await adminApiFetch<unknown>(`/admin/customers/${encodeURIComponent(id)}`);
  return parseOrThrow(AdminCustomerDetailSchema, data, 'this customer');
}

/** Blocks every number of the customer. */
export async function blockAdminCustomer(id: string, reason: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/customers/${encodeURIComponent(id)}/block`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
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

const customerPath = (id: string, rest = ''): string =>
  `/admin/customers/${encodeURIComponent(id)}${rest}`;

const send = (path: string, method: string, body?: unknown) =>
  adminApiFetch<unknown>(path, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

export const updateAdminCustomer = (id: string, input: AdminCustomerUpdate) =>
  send(customerPath(id), 'PATCH', input);

export const addAdminCustomerPhone = (id: string, input: AdminCustomerPhoneInput) =>
  send(customerPath(id, '/phones'), 'POST', input);

export const updateAdminCustomerPhone = (
  id: string,
  phoneId: string,
  input: AdminCustomerPhoneUpdate,
) => send(customerPath(id, `/phones/${encodeURIComponent(phoneId)}`), 'PATCH', input);

export const removeAdminCustomerPhone = (id: string, phoneId: string) =>
  send(customerPath(id, `/phones/${encodeURIComponent(phoneId)}`), 'DELETE');

export const addAdminCustomerAddress = (id: string, input: AdminCustomerAddressInput) =>
  send(customerPath(id, '/addresses'), 'POST', input);

export const updateAdminCustomerAddress = (
  id: string,
  addressId: string,
  input: AdminCustomerAddressInput,
) => send(customerPath(id, `/addresses/${encodeURIComponent(addressId)}`), 'PUT', input);

export const removeAdminCustomerAddress = (id: string, addressId: string) =>
  send(customerPath(id, `/addresses/${encodeURIComponent(addressId)}`), 'DELETE');

/** Folds `sourceId` (a duplicate) into customer `id`. */
export const mergeAdminCustomers = (id: string, sourceId: string) =>
  send(customerPath(id, '/merge'), 'POST', { sourceId });

// ---------------------------------------------------------------------------
// Address form
// ---------------------------------------------------------------------------

export interface AddressFormValues {
  label: string;
  district: string;
  city: string;
  address: string;
  isDefault: boolean;
}

export type AddressFormField = keyof AddressFormValues;

export const emptyAddressForm = (): AddressFormValues => ({
  label: '',
  district: '',
  city: '',
  address: '',
  isDefault: false,
});

export const addressToForm = (a: AdminCustomerAddress): AddressFormValues => ({
  label: a.label ?? '',
  district: a.district ?? '',
  city: a.city ?? '',
  address: a.address,
  isDefault: a.isDefault,
});

export type AddressFormResult =
  | { ok: true; input: AdminCustomerAddressInput }
  | { ok: false; errors: Partial<Record<AddressFormField, string>> };

export function addressFormToInput(values: AddressFormValues): AddressFormResult {
  const parsed = AdminCustomerAddressInputSchema.safeParse(values);
  if (parsed.success) return { ok: true, input: parsed.data };
  const errors: Partial<Record<AddressFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as AddressFormField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors };
}

/** "House 1, Road 2, Mirpur, Dhaka". */
export function formatCustomerAddress(
  a: Pick<AdminCustomerAddress, 'address' | 'city' | 'district'>,
): string {
  return [a.address, a.city, a.district].filter(Boolean).join(', ');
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
  district: string;
}

export type CustomerFormField = keyof CustomerFormValues;

export const emptyCustomerForm = (): CustomerFormValues => ({
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  district: '',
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
