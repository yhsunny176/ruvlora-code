import { describe, it, expect } from 'vitest';
import {
  AdminCustomerBlockSchema,
  AdminCustomerCreateSchema,
  AdminCustomerListQuerySchema,
} from '../src';

describe('AdminCustomerListQuerySchema', () => {
  it('defaults to the most recent customers, 20 per page', () => {
    expect(AdminCustomerListQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      sort: 'recent',
      segment: 'all',
    });
  });

  it('accepts a search, sort and segment', () => {
    expect(
      AdminCustomerListQuerySchema.parse({ q: ' 5678 ', sort: 'spent', segment: 'risky' }),
    ).toMatchObject({ q: '5678', sort: 'spent', segment: 'risky' });
  });

  it('rejects an unknown sort', () => {
    expect(AdminCustomerListQuerySchema.safeParse({ sort: 'name' }).success).toBe(false);
  });

  it('accepts a joined-date range and rejects a reversed or bad one', () => {
    expect(
      AdminCustomerListQuerySchema.parse({ from: '2026-12-01', to: '2026-12-31' }),
    ).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    expect(
      AdminCustomerListQuerySchema.safeParse({ from: '2026-12-31', to: '2026-12-01' }).success,
    ).toBe(false);
    expect(AdminCustomerListQuerySchema.safeParse({ from: '2026-13-01' }).success).toBe(false);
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

describe('AdminCustomerCreateSchema', () => {
  it('stores the phone as 01… and blank optional fields as null', () => {
    expect(
      AdminCustomerCreateSchema.parse({
        name: ' Rahim Uddin ',
        phone: '+880 1712-345678',
        email: '',
        address: '  ',
        city: 'Mirpur',
      }),
    ).toEqual({
      name: 'Rahim Uddin',
      phone: '01712345678',
      email: null,
      address: null,
      city: 'Mirpur',
      district: null,
    });
  });

  it('rejects a bad phone, a short name and a bad email', () => {
    expect(AdminCustomerCreateSchema.safeParse({ name: 'Rahim', phone: '0123' }).success).toBe(
      false,
    );
    expect(AdminCustomerCreateSchema.safeParse({ name: 'R', phone: '01712345678' }).success).toBe(
      false,
    );
    expect(
      AdminCustomerCreateSchema.safeParse({
        name: 'Rahim',
        phone: '01712345678',
        email: 'not-an-email',
      }).success,
    ).toBe(false);
  });
});
