import {
  AdminBlockedEntitySchema,
  AdminBlocklistCreateSchema,
  AdminBlocklistResponseSchema,
  BlockedEntityTypeEnum,
  toLocalBdPhone,
  type AdminBlockedEntity,
  type AdminBlocklistCreate,
  type AdminBlocklistResponse,
  type BlockedEntityType,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

// ---------------------------------------------------------------------------
// URL <-> filters
// ---------------------------------------------------------------------------

export interface BlocklistParams {
  type: BlockedEntityType;
  q?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
}

export const BLOCKLIST_TABS: ReadonlyArray<{ id: BlockedEntityType; label: string }> = [
  { id: 'phone', label: 'Phone numbers' },
  { id: 'ip', label: 'IP addresses' },
];

/** The Phone tab is the default; a bad `type` falls back to it. */
export function parseBlocklistUrl(search: URLSearchParams): BlocklistParams {
  const type = BlockedEntityTypeEnum.safeParse(search.get('type'));
  const result: BlocklistParams = { type: type.success ? type.data : 'phone' };
  const q = search.get('q')?.trim();
  if (q) result.q = q.slice(0, 100);
  const page = Number(search.get('page'));
  if (Number.isInteger(page) && page > 1) result.page = page;
  return result;
}

/** Admin URL for the page (page size is not part of the URL). */
export function blocklistHref(params: BlocklistParams): string {
  const qs = new URLSearchParams();
  if (params.type !== 'phone') qs.set('type', params.type);
  if (params.q) qs.set('q', params.q);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  const search = qs.toString();
  return `/customers/blocklist${search ? `?${search}` : ''}`;
}

/**
 * API query. Phones are stored as `01…`, so a phone search typed as `+880 17…` is turned
 * into the stored form first.
 */
export function blocklistApiSearch(params: BlocklistParams): string {
  const qs = new URLSearchParams({ type: params.type });
  const q = params.q?.trim();
  if (q) qs.set('q', params.type === 'phone' ? toLocalBdPhone(q) : q);
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  return `?${qs.toString()}`;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminBlocklistKeys = {
  all: ['admin-blocklist'] as const,
  list: (params: BlocklistParams) => ['admin-blocklist', 'list', params] as const,
  count: (type: BlockedEntityType) => ['admin-blocklist', 'count', type] as const,
};

export async function listBlocklist(params: BlocklistParams): Promise<AdminBlocklistResponse> {
  const data = await adminApiFetch<unknown>(`/admin/blocklist${blocklistApiSearch(params)}`);
  const parsed = AdminBlocklistResponseSchema.safeParse(data);
  if (!parsed.success) throw new Error('The server sent the blocklist in an unexpected format.');
  return parsed.data;
}

/** How many entries of one type are blocked (a 1-row page; only `total` is used). */
export async function countBlocklist(type: BlockedEntityType): Promise<number> {
  return (await listBlocklist({ type, limit: 1 })).total;
}

export async function addToBlocklist(input: AdminBlocklistCreate): Promise<AdminBlockedEntity> {
  const data = await adminApiFetch<unknown>('/admin/blocklist', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const parsed = AdminBlockedEntitySchema.safeParse(data);
  if (!parsed.success) throw new Error('The server sent the new entry in an unexpected format.');
  return parsed.data;
}

export async function removeFromBlocklist(id: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/blocklist/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// ---------------------------------------------------------------------------
// Add form
// ---------------------------------------------------------------------------

export interface BlocklistFormValues {
  type: BlockedEntityType;
  value: string;
  reason: string;
}

export type BlocklistFormField = 'value' | 'reason';

export type BlocklistFormResult =
  | { ok: true; input: AdminBlocklistCreate }
  | { ok: false; errors: Partial<Record<BlocklistFormField, string>> };

function fieldErrors(values: BlocklistFormValues): Partial<Record<BlocklistFormField, string>> {
  const errors: Partial<Record<BlocklistFormField, string>> = {};
  const parsed = AdminBlocklistCreateSchema.safeParse(values);
  if (parsed.success) return errors;
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as BlocklistFormField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

/**
 * Validates with the API's schema (phone -> `01…`, IPv6 lowercased). The schema only checks
 * the phone/IP once the plain fields pass, so the value is checked again on its own to show
 * both messages at once.
 */
export function blocklistFormToInput(values: BlocklistFormValues): BlocklistFormResult {
  const parsed = AdminBlocklistCreateSchema.safeParse(values);
  if (parsed.success) return { ok: true, input: parsed.data };
  const errors = fieldErrors(values);
  if (!errors.value && errors.reason) {
    const valueError = fieldErrors({ ...values, reason: 'x' }).value;
    if (valueError) errors.value = valueError;
  }
  return { ok: false, errors };
}
