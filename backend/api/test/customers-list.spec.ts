import { PgDialect } from 'drizzle-orm/pg-core';
import { AdminCustomerListQuerySchema } from '@ruvlora/shared';
import { customerListSql } from '../src/modules/customers/customers.query';

const render = (query: Record<string, unknown>) =>
  new PgDialect().sqlToQuery(customerListSql(AdminCustomerListQuerySchema.parse(query)));

describe('customerListSql joined-date filter', () => {
  it('adds no date filter when no range is given', () => {
    expect(render({}).sql).not.toContain('c.created_at >=');
  });

  it('filters by inclusive Asia/Dhaka days', () => {
    const { sql, params } = render({ from: '2026-12-01', to: '2026-12-31' });
    expect(sql).toContain('c.created_at >=');
    expect(sql).toContain('c.created_at <');
    const dates = params.filter((p): p is string => typeof p === 'string' && p.includes('T'));
    // 1 Dec 00:00 Dhaka = 30 Nov 18:00 UTC; end is exclusive, the day after the 31st.
    expect(dates).toEqual(['2026-11-30T18:00:00.000Z', '2026-12-31T18:00:00.000Z']);
  });

  it('supports an open-ended range', () => {
    const { sql } = render({ from: '2026-12-01' });
    expect(sql).toContain('c.created_at >=');
    expect(sql).not.toContain('c.created_at <');
  });
});
