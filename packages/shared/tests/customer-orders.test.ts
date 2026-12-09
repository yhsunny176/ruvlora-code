import { describe, it, expect } from 'vitest';
import {
  CustomerOrderCancelSchema,
  CustomerOrderNumberSchema,
  OrderStatusEnum,
  customerCanCancelOrder,
  isCustomerCancelEntry,
} from '../src';

describe('customer order cancel rules', () => {
  it('allows cancel only while pending', () => {
    const allowed = OrderStatusEnum.options.filter(customerCanCancelOrder);
    expect(allowed).toEqual(['pending']);
  });

  it('accepts an empty body or a short reason, and rejects extra fields', () => {
    expect(CustomerOrderCancelSchema.parse({})).toEqual({});
    expect(CustomerOrderCancelSchema.parse({ reason: '  Ordered by mistake ' })).toEqual({
      reason: 'Ordered by mistake',
    });
    expect(CustomerOrderCancelSchema.safeParse({ reason: 'x'.repeat(301) }).success).toBe(false);
    expect(CustomerOrderCancelSchema.safeParse({ status: 'delivered' }).success).toBe(false);
  });

  it('accepts real order numbers only', () => {
    expect(CustomerOrderNumberSchema.parse('RL-20261209-AB12')).toBe('RL-20261209-AB12');
    for (const bad of ['', 'rl-20261209-ab12', "RL-20261209-AB12' OR 1=1", '../admin', '123']) {
      expect(CustomerOrderNumberSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe('isCustomerCancelEntry', () => {
  const base = { changedByAdminId: null, toStatus: 'cancelled', note: 'Cancelled by customer' };
  it('matches a customer cancel with or without a reason', () => {
    expect(isCustomerCancelEntry(base)).toBe(true);
    expect(isCustomerCancelEntry({ ...base, note: 'Cancelled by customer: wrong size' })).toBe(
      true,
    );
  });
  it('never matches an admin entry, another status, or another note', () => {
    expect(isCustomerCancelEntry({ ...base, changedByAdminId: 'admin-1' })).toBe(false);
    expect(isCustomerCancelEntry({ ...base, toStatus: 'returned' })).toBe(false);
    expect(isCustomerCancelEntry({ ...base, note: null })).toBe(false);
  });
});
