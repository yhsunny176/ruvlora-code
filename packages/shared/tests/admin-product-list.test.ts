import { describe, it, expect } from 'vitest';
import { AdminProductBulkStatusSchema, AdminProductListQuerySchema } from '../src';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

describe('AdminProductBulkStatusSchema', () => {
  it('accepts a list of product ids and a target publish state', () => {
    const parsed = AdminProductBulkStatusSchema.parse({ ids: [id(1), id(2)], isActive: true });
    expect(parsed.ids).toHaveLength(2);
  });

  it('rejects an empty selection', () => {
    expect(AdminProductBulkStatusSchema.safeParse({ ids: [], isActive: false }).success).toBe(
      false,
    );
  });

  it('rejects non-uuid ids and more than 100 ids', () => {
    expect(AdminProductBulkStatusSchema.safeParse({ ids: ['x'], isActive: true }).success).toBe(
      false,
    );
    const many = Array.from({ length: 101 }, (_, i) => id(i % 100));
    expect(AdminProductBulkStatusSchema.safeParse({ ids: many, isActive: true }).success).toBe(
      false,
    );
  });

  it('de-duplicates ids', () => {
    const parsed = AdminProductBulkStatusSchema.parse({ ids: [id(1), id(1)], isActive: true });
    expect(parsed.ids).toEqual([id(1)]);
  });
});

describe('AdminProductListQuerySchema', () => {
  it('coerces query-string numbers and applies defaults', () => {
    const parsed = AdminProductListQuerySchema.parse({ page: '2', limit: '25' });
    expect(parsed).toMatchObject({ page: 2, limit: 25, status: 'all' });
  });

  it('accepts a stock state filter and rejects unknown ones', () => {
    expect(AdminProductListQuerySchema.parse({ stockState: 'low_stock' }).stockState).toBe(
      'low_stock',
    );
    expect(AdminProductListQuerySchema.safeParse({ stockState: 'nope' }).success).toBe(false);
  });

  it('caps limit at 100 and drops blank search', () => {
    expect(AdminProductListQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
    expect(AdminProductListQuerySchema.parse({ search: '   ' }).search).toBeUndefined();
  });
});
