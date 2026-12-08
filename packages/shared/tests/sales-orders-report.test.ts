import { describe, expect, it } from 'vitest';
import { SALES_DEFAULT_STATUSES, SalesOrdersQuerySchema } from '../src';

describe('SalesOrdersQuerySchema', () => {
  const base = { from: '2026-12-01', to: '2026-12-05' };

  it('defaults paging and leaves statuses to the server default', () => {
    expect(SalesOrdersQuerySchema.parse(base)).toEqual({ ...base, page: 1, limit: 50 });
  });

  it('reads a comma list of statuses and the other filters', () => {
    const parsed = SalesOrdersQuerySchema.parse({
      ...base,
      status: 'delivered,returned,delivered',
      source: 'whatsapp',
      zoneId: '123e4567-e89b-12d3-a456-426614174000',
      q: '  0171 ',
      page: '2',
      limit: '100',
    });
    expect(parsed).toMatchObject({
      status: ['delivered', 'returned'],
      source: 'whatsapp',
      q: '0171',
      page: 2,
      limit: 100,
    });
  });

  it('rejects bad ranges, statuses and limits', () => {
    expect(SalesOrdersQuerySchema.safeParse({ from: '2026-12-05', to: '2026-12-01' }).success).toBe(
      false,
    );
    expect(SalesOrdersQuerySchema.safeParse({ from: '2025-01-01', to: '2026-12-01' }).success).toBe(
      false,
    );
    expect(SalesOrdersQuerySchema.safeParse({ ...base, status: 'lost' }).success).toBe(false);
    expect(SalesOrdersQuerySchema.safeParse({ ...base, limit: '101' }).success).toBe(false);
    expect(SalesOrdersQuerySchema.safeParse({ ...base, zoneId: 'x' }).success).toBe(false);
  });
});

describe('SALES_DEFAULT_STATUSES', () => {
  it('is every status except cancelled', () => {
    expect(SALES_DEFAULT_STATUSES).toEqual([
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'returned',
    ]);
  });
});
