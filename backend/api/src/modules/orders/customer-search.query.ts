import { sql, type SQL } from 'drizzle-orm';
import {
  toLocalBdPhone,
  type AdminCustomerSearchResponse,
  type AdminCustomerSuggestion,
} from '@ruvlora/shared';
import { db } from '../../database';
import { phoneSearchDigits } from './orders-admin.mappers';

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
  phone: string;
  fullName: string;
  email: string | null;
  defaultAddress: string | null;
  defaultCity: string | null;
  lastName: string | null;
  lastEmail: string | null;
  lastAddress: string | null;
  lastCity: string | null;
  lastDistrict: string | null;
  lastOrderAt: Date | string;
  orderCount: number | string;
}

/** Latest order details first; the saved customer record fills the gaps. */
export function toCustomerSuggestion(row: CustomerSearchRawRow): AdminCustomerSuggestion {
  return {
    phone: toLocalBdPhone(row.phone),
    name: row.lastName || row.fullName,
    email: row.lastEmail ?? row.email,
    address: row.lastAddress ?? row.defaultAddress,
    district: row.lastDistrict,
    city: row.lastCity ?? row.defaultCity,
    orderCount: Number(row.orderCount),
    lastOrderAt: new Date(row.lastOrderAt).toISOString(),
  };
}

const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

function matchSql(term: CustomerSearchTerm): SQL {
  if (term.kind === 'phone') return sql`c.phone ilike ${`%${term.digits}%`}`;
  const pattern = `%${escapeLike(term.text)}%`;
  return sql`(c.full_name ilike ${pattern} or lo.customer_name ilike ${pattern})`;
}

/**
 * Customers with at least one order outside Trash whose phone contains the digits or whose name
 * contains the text, newest order first. One statement (Supabase pooler budget).
 */
export async function searchOrderCustomers(q: string): Promise<AdminCustomerSearchResponse> {
  const term = customerSearchTerm(q);
  if (!term) return { items: [] };
  const result = await db.execute<Record<string, unknown>>(sql`
    select
      c.phone as "phone",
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
      lo.order_count as "orderCount"
    from customers c
    join lateral (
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
    order by lo.created_at desc
    limit ${CUSTOMER_SEARCH_LIMIT}
  `);
  return {
    items: (result.rows as unknown as CustomerSearchRawRow[]).map(toCustomerSuggestion),
  };
}
