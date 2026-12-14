import { sql } from 'drizzle-orm';
import { db } from '../src/database';
import { orders } from '../src/database/schema';
import { qualifiedOrderId } from '../src/common/qualified-order-id';

describe('qualifiedOrderId', () => {
  it('stays "orders"."id" inside a subquery of a single-table select (plain orders.id does not)', () => {
    const subquery = (ref: unknown) =>
      db
        .select({ n: sql`(select count(*) from order_items oi where oi.order_id = ${ref})` })
        .from(orders)
        .toSQL().sql;

    expect(subquery(qualifiedOrderId)).toContain('oi.order_id = "orders"."id"');
    // The trap this helper exists for: Drizzle renders a bare "id" here.
    expect(subquery(orders.id)).toContain('oi.order_id = "id"');
  });
});
