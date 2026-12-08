import { describe, it, expect } from 'vitest';
import { AdminCustomerBlockSchema, AdminCustomerListQuerySchema } from '../src';

describe('AdminCustomerListQuerySchema', () => {
  it('defaults to the most recent customers, 20 per page', () => {
    expect(AdminCustomerListQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      sort: 'recent',
      blocked: 'all',
    });
  });

  it('accepts a search, sort and blocked filter', () => {
    expect(
      AdminCustomerListQuerySchema.parse({ q: ' 5678 ', sort: 'spent', blocked: 'blocked' }),
    ).toMatchObject({ q: '5678', sort: 'spent', blocked: 'blocked' });
  });

  it('rejects an unknown sort', () => {
    expect(AdminCustomerListQuerySchema.safeParse({ sort: 'name' }).success).toBe(false);
  });
});

describe('AdminCustomerBlockSchema', () => {
  it('requires a reason', () => {
    expect(AdminCustomerBlockSchema.safeParse({ reason: '  ' }).success).toBe(false);
    expect(AdminCustomerBlockSchema.parse({ reason: ' Fake orders ' })).toEqual({
      reason: 'Fake orders',
    });
  });
});
