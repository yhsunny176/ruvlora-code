import { sql } from 'drizzle-orm';

/**
 * `"orders"."id"` for correlated subqueries. Drizzle drops the table name from columns in
 * single-table selects, so `${orders.id}` inside a subquery over order_items would bind to
 * order_items.id and match nothing.
 */
export const qualifiedOrderId = sql`${sql.identifier('orders')}.${sql.identifier('id')}`;
