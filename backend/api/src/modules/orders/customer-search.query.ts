import { sql, type SQL } from 'drizzle-orm';
import {
  toLocalBdPhone,
  type AdminCustomerSearchResponse,
  type AdminCustomerSuggestion,
} from '@ruvlora/shared';
import { db } from '../../database';
import { phoneSearchDigits } from '../../common/search-filters';

export const CUSTOMER_SEARCH_LIMIT = 8;

export type CustomerSearchTerm = { kind: 'phone'; digits: string } | { kind: 'name'; text: string };

/** 4+ digits = part of a phone number (any position, e.g. the last 4); 2+ other characters = name. */
export function customerSearchTerm(q: string): CustomerSearchTerm | null {
  const text = q.trim();
  const digits = phoneSearchDigits(text);
  if (digits) return digits.length >= 4 ? { kind: 'phone', digits } : null;
  if (/^\+?[\d\s-]+$/.test(text)) return null; // a short number fragment
  return text.length >= 2 ? { kind: 'name', text } : null;
}

/** One row of the search statement. */
export interface CustomerSearchRawRow {
  customerId: string;
  phone: string;
  /** The customer's number that matched a phone search. */
  matchedPhone?: string | null;
  fullName: string;
  email: string | null;
  defaultAddress: string | null;
  defaultCity: string | null;
  lastName: string | null;
  lastEmail: string | null;
  lastAddress: string | null;
  lastCity: string | null;
  lastDistrict: string | null;
  lastOrderAt: Date | string | null;
  orderCount: number | string | null;
  addresses?: Array<{
    id: string;
    label: string | null;
    district: string | null;
    city: string | null;
    address: string;
    isDefault: boolean;
  }> | null;
}

/**
 * The saved customer (name, email, default address) first, as the admin keeps it; the latest
 * order fills the gaps (customers saved before addresses existed).
 */
export function toCustomerSuggestion(row: CustomerSearchRawRow): AdminCustomerSuggestion {
  const addresses = (row.addresses ?? []).map((a) => ({ ...a, isDefault: Boolean(a.isDefault) }));
  const preferred = addresses[0];
  return {
    customerId: row.customerId,
    phone: toLocalBdPhone(row.matchedPhone ?? row.phone),
    name: row.fullName || row.lastName || '',
    email: row.email ?? row.lastEmail,
    address: preferred?.address ?? row.lastAddress ?? row.defaultAddress,
    district: preferred ? preferred.district : row.lastDistrict,
    city: preferred ? preferred.city : (row.lastCity ?? row.defaultCity),
    orderCount: Number(row.orderCount ?? 0),
    lastOrderAt: row.lastOrderAt ? new Date(row.lastOrderAt).toISOString() : null,
    addresses,
  };
}

const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

function matchSql(term: CustomerSearchTerm | null): SQL {
  if (!term) return sql`true`; // empty search: the most recent customers
  if (term.kind === 'phone') {
    const pattern = `%${term.digits}%`;
    return sql`(c.phone ilike ${pattern} or exists (
      select 1 from customer_phones cp where cp.customer_id = c.id and cp.phone like ${pattern}
    ))`;
  }
  const pattern = `%${escapeLike(term.text)}%`;
  return sql`(c.full_name ilike ${pattern} or lo.customer_name ilike ${pattern})`;
}

/** For a phone search, the customer's number that matched (primary first). */
function matchedPhoneSql(term: CustomerSearchTerm | null): SQL {
  if (term?.kind !== 'phone') return sql`null`;
  return sql`(select cp.phone from customer_phones cp
    where cp.customer_id = c.id and cp.phone like ${`%${term.digits}%`}
    order by cp.is_primary desc limit 1)`;
}

/**
 * Saved customers (with or without orders outside Trash) whose numbers contain the digits or
 * whose name contains the text; an empty search lists the most recent. Newest activity first.
 * One statement (Supabase pooler budget).
 */
export async function searchOrderCustomers(q: string): Promise<AdminCustomerSearchResponse> {
  const term = q.trim() ? customerSearchTerm(q) : null;
  if (q.trim() && !term) return { items: [] };
  const result = await db.execute<Record<string, unknown>>(sql`
    select
      c.id as "customerId",
      c.phone as "phone",
      ${matchedPhoneSql(term)} as "matchedPhone",
      c.full_name as "fullName",
      c.email as "email",
      c.default_address as "defaultAddress",
      c.default_city as "defaultCity",
      lo.customer_name as "lastName",
      lo.customer_email as "lastEmail",
      lo.delivery_address as "lastAddress",
      lo.delivery_city as "lastCity",
      lo.delivery_district as "lastDistrict",
      lo.created_at as "lastOrderAt",
      lo.order_count as "orderCount",
      (
        select json_agg(x order by x."isDefault" desc, x.last_used desc nulls last)
        from (
          select a.id, a.label, a.district, a.city, a.address, a.is_default as "isDefault",
            a.last_used_at as last_used
          from customer_addresses a
          where a.customer_id = c.id
          order by a.is_default desc, a.last_used_at desc nulls last
          limit 10
        ) x
      ) as "addresses"
    from customers c
    left join lateral (
      select
        o.customer_name,
        o.customer_email,
        o.delivery_address,
        o.delivery_city,
        o.delivery_district,
        o.created_at,
        count(*) over () as order_count
      from orders o
      where o.customer_id = c.id and o.deleted_at is null
      order by o.created_at desc
      limit 1
    ) lo on true
    where ${matchSql(term)}
    order by coalesce(lo.created_at, c.created_at) desc, c.id
    limit ${CUSTOMER_SEARCH_LIMIT}
  `);
  return {
    items: (result.rows as unknown as CustomerSearchRawRow[]).map(toCustomerSuggestion),
  };
}
