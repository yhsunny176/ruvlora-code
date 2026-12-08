import { sql, type SQL } from 'drizzle-orm';
import {
  OrderStatusEnum,
  toLocalBdPhone,
  type AdminCustomerDetail,
  type AdminCustomerListItem,
  type AdminCustomerListQuery,
  type AdminCustomerOrder,
} from '@ruvlora/shared';
import { phoneSearchDigits } from '../orders/orders-admin.mappers';

type Num = number | string;
type When = Date | string;

/** One row of the directory statement (numbers may arrive as strings from pg). */
export interface CustomerRawRow {
  id: string;
  phone: string;
  fullName: string;
  email: string | null;
  createdAt: When;
  district: string | null;
  totalOrders: Num;
  delivered: Num;
  cancelled: Num;
  returned: Num;
  open: Num;
  spent: Num;
  lastOrderAt: When | null;
  isBlocked: boolean;
  totalRows?: Num;
}

export interface CustomerDetailRawRow extends CustomerRawRow {
  address: string | null;
  city: string | null;
  block: { id: string; reason: string | null; blockedBy: string | null; createdAt: When } | null;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    totalAmount: Num;
    cancelReason: string | null;
    createdAt: When;
  }> | null;
}

export const CUSTOMER_RECENT_ORDERS_LIMIT = 100;

const iso = (value: When): string => new Date(value).toISOString();

export function toCustomerListItem(row: CustomerRawRow): AdminCustomerListItem {
  return {
    id: row.id,
    phone: toLocalBdPhone(row.phone),
    name: row.fullName,
    email: row.email,
    district: row.district,
    orders: {
      total: Number(row.totalOrders),
      delivered: Number(row.delivered),
      cancelled: Number(row.cancelled),
      returned: Number(row.returned),
      open: Number(row.open),
    },
    totalSpent: Number(row.spent),
    lastOrderAt: row.lastOrderAt ? iso(row.lastOrderAt) : null,
    isBlocked: Boolean(row.isBlocked),
    createdAt: iso(row.createdAt),
  };
}

function toCustomerOrder(
  order: NonNullable<CustomerDetailRawRow['recentOrders']>[number],
): AdminCustomerOrder {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: OrderStatusEnum.parse(order.status),
    totalAmount: Number(order.totalAmount),
    cancelReason: order.cancelReason,
    createdAt: iso(order.createdAt),
  };
}

export function toCustomerDetail(row: CustomerDetailRawRow): AdminCustomerDetail {
  return {
    ...toCustomerListItem(row),
    address: row.address,
    city: row.city,
    block: row.block
      ? {
          id: row.block.id,
          reason: row.block.reason,
          blockedBy: row.block.blockedBy,
          createdAt: iso(row.block.createdAt),
        }
      : null,
    recentOrders: (row.recentOrders ?? []).map(toCustomerOrder),
  };
}

export type CustomerDirectorySearch =
  { kind: 'phone'; digits: string } | { kind: 'name'; text: string };

/** 3+ digits (optionally +880…) = part of a phone; anything else = part of the name. */
export function customerDirectorySearch(q: string): CustomerDirectorySearch {
  const digits = phoneSearchDigits(q);
  return digits ? { kind: 'phone', digits } : { kind: 'name', text: q.trim() };
}

const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

/** The phone in its local `01…` form, in SQL. */
const localPhone = sql`regexp_replace(c.phone, '^\\+?880', '0')`;

/** Blocklist match on any spelling of the customer's phone (checkout reads the same table). */
const blockedMatch = sql`b.type = 'phone' and b.value in (c.phone, ${localPhone}, '+88' || ${localPhone})`;

/** Columns shared by the list and the detail; needs the `s` and `lo` laterals below. */
const customerColumns = sql`
  c.id as "id",
  c.phone as "phone",
  c.full_name as "fullName",
  c.email as "email",
  c.created_at as "createdAt",
  lo.delivery_district as "district",
  s.total_orders as "totalOrders",
  s.delivered as "delivered",
  s.cancelled as "cancelled",
  s.returned as "returned",
  s.open as "open",
  s.spent as "spent",
  s.last_order_at as "lastOrderAt",
  exists (select 1 from blocked_entities b where ${blockedMatch}) as "isBlocked"`;

/** Order outcomes (Trash left out) and the latest order, per customer `c`. */
const customerLaterals = sql`
  cross join lateral (
    select
      count(*) as total_orders,
      count(*) filter (where o.status = 'delivered') as delivered,
      count(*) filter (where o.status = 'cancelled') as cancelled,
      count(*) filter (where o.status = 'returned') as returned,
      count(*) filter (where o.status in ('pending', 'confirmed', 'processing', 'shipped')) as open,
      coalesce(sum(o.total_amount) filter (where o.status = 'delivered'), 0) as spent,
      max(o.created_at) as last_order_at
    from orders o
    where o.customer_id = c.id and o.deleted_at is null
  ) s
  left join lateral (
    select o.delivery_district, o.delivery_address, o.delivery_city
    from orders o
    where o.customer_id = c.id and o.deleted_at is null
    order by o.created_at desc
    limit 1
  ) lo on true`;

function searchSql(q: string): SQL {
  const term = customerDirectorySearch(q);
  if (term.kind === 'phone') return sql`${localPhone} like ${`%${term.digits}%`}`;
  return sql`c.full_name ilike ${`%${escapeLike(term.text)}%`}`;
}

const ORDER_BY: Record<AdminCustomerListQuery['sort'], SQL> = {
  recent: sql`s.last_order_at desc nulls last, c.created_at desc, c.id`,
  orders: sql`s.total_orders desc, s.last_order_at desc nulls last, c.id`,
  spent: sql`s.spent desc, s.last_order_at desc nulls last, c.id`,
};

const isBlockedSql = sql`exists (select 1 from blocked_entities b where ${blockedMatch})`;

/** Segment filters on the `s` lateral (see `AdminCustomerSegmentEnum`). */
const SEGMENT_FILTER: Record<AdminCustomerListQuery['segment'], SQL | null> = {
  all: null,
  repeat: sql`s.delivered >= 2`,
  risky: sql`(s.cancelled + s.returned) > 0`,
  blocked: isBlockedSql,
};

/** Directory page; one statement (total via a window count). */
export function customerListSql(query: AdminCustomerListQuery): SQL {
  const filters: SQL[] = [];
  if (query.q) filters.push(searchSql(query.q));
  const segment = SEGMENT_FILTER[query.segment];
  if (segment) filters.push(segment);
  const where = filters.length ? sql`where ${sql.join(filters, sql` and `)}` : sql``;
  return sql`
    select ${customerColumns}, count(*) over () as "totalRows"
    from customers c
    ${customerLaterals}
    ${where}
    order by ${ORDER_BY[query.sort]}
    limit ${query.limit} offset ${(query.page - 1) * query.limit}`;
}

/** Stat-card counts over the whole directory; one statement. */
export function customerStatsSql(): SQL {
  return sql`
    select
      count(*) as "total",
      count(*) filter (where ${SEGMENT_FILTER.repeat}) as "repeat",
      count(*) filter (where ${SEGMENT_FILTER.risky}) as "risky",
      count(*) filter (where ${isBlockedSql}) as "blocked"
    from customers c
    ${customerLaterals}`;
}

/** One customer with address, blocklist entry and recent orders; one statement. */
export function customerDetailSql(id: string): SQL {
  return sql`
    select ${customerColumns},
      coalesce(lo.delivery_address, c.default_address) as "address",
      coalesce(lo.delivery_city, c.default_city) as "city",
      (
        select json_build_object(
          'id', b.id, 'reason', b.reason, 'blockedBy', b.blocked_by, 'createdAt', b.created_at
        )
        from blocked_entities b
        where ${blockedMatch}
        order by b.created_at desc
        limit 1
      ) as "block",
      (
        select json_agg(r order by r."createdAt" desc)
        from (
          select o.id, o.order_number as "orderNumber", o.status, o.total_amount as "totalAmount",
            o.cancel_reason as "cancelReason", o.created_at as "createdAt"
          from orders o
          where o.customer_id = c.id and o.deleted_at is null
          order by o.created_at desc
          limit ${CUSTOMER_RECENT_ORDERS_LIMIT}
        ) r
      ) as "recentOrders"
    from customers c
    ${customerLaterals}
    where c.id = ${id}`;
}
