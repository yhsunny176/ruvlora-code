import { sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../database';
import {
  orders,
  orderStatusHistory,
  inventoryLogs,
  adminUsers,
  orderFraudChecks,
} from '../../database/schema';
import type { FraudCheckSettings } from '@ruvlora/shared';

/**
 * SQL twin of the shared `riskLevel` (same order of rules), plus `unchecked` when there is no
 * `done` check, so `?risk=` filters and counts in the database. Keep the two in step.
 */
export function fraudRiskSql(settings: FraudCheckSettings): SQL<string> {
  const f = orderFraudChecks;
  return sql<string>`case
    when ${f.status} is distinct from 'done' then 'unchecked'
    when ${f.reports} > 0 then 'high'
    when ${f.successRate} is null or ${f.totalParcels} < ${settings.minParcels} then 'new'
    when ${f.successRate} < ${settings.highBelow} then 'high'
    when ${f.successRate} < ${settings.safeFrom} then 'medium'
    else 'safe'
  end`;
}

/** The check columns the order list shows (no couriers). */
export const listFraudCheckColumns = {
  status: orderFraudChecks.status,
  provider: orderFraudChecks.provider,
  totalParcels: orderFraudChecks.totalParcels,
  delivered: orderFraudChecks.delivered,
  returned: orderFraudChecks.returned,
  reports: orderFraudChecks.reports,
  successRate: orderFraudChecks.successRate,
  checkedAt: orderFraudChecks.checkedAt,
  lastError: orderFraudChecks.lastError,
};

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Second admin_users join (who moved the order to trash). */
export const deletedBy = alias(adminUsers, 'deleted_by_admin');

/**
 * `"orders"."id"` written out in full: Drizzle drops the table name on single-table selects,
 * and a bare "id" inside a correlated subquery would bind to the subquery's own table.
 */
const outerOrderId = sql`${sql.identifier('orders')}.${sql.identifier('id')}`;

/** Latest status-history note for the order's move into `status`. */
const latestHistoryNote = (status: 'cancelled' | 'returned') => sql`(
  select nullif(trim(h.note), '') from ${orderStatusHistory} h
  where h.order_id = ${outerOrderId} and h.to_status = ${status}
  order by h.created_at desc limit 1
)`;

/** Why a cancelled/returned order ended: the cancel reason or the return note. */
export const orderReasonSql = sql<string | null>`case
  when ${orders.status} = 'cancelled'
    then coalesce(nullif(trim(${orders.cancelReason}), ''), ${latestHistoryNote('cancelled')})
  when ${orders.status} = 'returned' then ${latestHistoryNote('returned')}
end`;

/** Units this order's cancellation or return put back in stock. */
export const unitsRestockedSql = sql<number>`(
  select coalesce(sum(l.quantity_change), 0)::int from ${inventoryLogs} l
  where l.reference_id = ${outerOrderId}
    and l.change_type in ('order_cancelled_restock', 'order_returned_restock')
)`;
