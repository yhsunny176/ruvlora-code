import { describe, it, expect } from 'vitest';
import {
  AdminBlocklistCreateSchema,
  AdminBlocklistQuerySchema,
  blockedPhoneSpellings,
} from '../src';

describe('AdminBlocklistCreateSchema', () => {
  it('stores phones in the local 01… form orders use', () => {
    const parsed = AdminBlocklistCreateSchema.parse({
      type: 'phone',
      value: '+880 1712-345678',
      reason: 'Refused three parcels',
    });
    expect(parsed).toEqual({
      type: 'phone',
      value: '01712345678',
      reason: 'Refused three parcels',
    });
  });

  it('rejects a phone that is not a Bangladesh mobile number', () => {
    const result = AdminBlocklistCreateSchema.safeParse({
      type: 'phone',
      value: '0123',
      reason: 'Fake orders',
    });
    expect(result.success).toBe(false);
  });

  it('accepts IPv4 and IPv6 and lowercases IPv6', () => {
    expect(
      AdminBlocklistCreateSchema.parse({ type: 'ip', value: ' 203.0.113.10 ', reason: 'Bots' })
        .value,
    ).toBe('203.0.113.10');
    expect(
      AdminBlocklistCreateSchema.parse({ type: 'ip', value: '2001:DB8::1', reason: 'Bots' }).value,
    ).toBe('2001:db8::1');
  });

  it('rejects an invalid IP', () => {
    expect(
      AdminBlocklistCreateSchema.safeParse({ type: 'ip', value: '999.1.1.1', reason: 'Bots' })
        .success,
    ).toBe(false);
  });

  it('requires a reason', () => {
    expect(
      AdminBlocklistCreateSchema.safeParse({ type: 'phone', value: '01712345678', reason: ' ' })
        .success,
    ).toBe(false);
  });
});

describe('AdminBlocklistQuerySchema', () => {
  it('defaults paging and keeps the type filter', () => {
    expect(AdminBlocklistQuerySchema.parse({ type: 'ip' })).toEqual({
      type: 'ip',
      page: 1,
      limit: 20,
    });
  });
});

describe('blockedPhoneSpellings', () => {
  it('covers the local and +880 spellings of one number', () => {
    expect(blockedPhoneSpellings('+8801712345678')).toEqual(['+8801712345678', '01712345678']);
    expect(blockedPhoneSpellings('01712345678')).toEqual(['01712345678', '+8801712345678']);
  });
});
