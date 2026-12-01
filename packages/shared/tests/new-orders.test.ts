import { describe, it, expect } from 'vitest';
import { AdminNewOrdersQuerySchema, AdminNewOrdersSchema } from '../src';

describe('AdminNewOrdersQuerySchema', () => {
  it('accepts no baseline (first poll) and an ISO timestamp', () => {
    expect(AdminNewOrdersQuerySchema.parse({})).toEqual({});
    expect(AdminNewOrdersQuerySchema.parse({ since: '2026-12-01T10:00:00.000Z' })).toEqual({
      since: '2026-12-01T10:00:00.000Z',
    });
  });

  it('accepts a timestamp with an offset', () => {
    expect(
      AdminNewOrdersQuerySchema.safeParse({ since: '2026-12-01T16:00:00+06:00' }).success,
    ).toBe(true);
  });

  it('rejects text that is not a timestamp', () => {
    expect(AdminNewOrdersQuerySchema.safeParse({ since: 'yesterday' }).success).toBe(false);
    expect(AdminNewOrdersQuerySchema.safeParse({ since: '2026-12-01' }).success).toBe(false);
  });
});

describe('AdminNewOrdersSchema', () => {
  it('parses a count with the newest order time and server time', () => {
    const value = {
      count: 2,
      latestAt: '2026-12-01T10:05:00.000Z',
      serverTime: '2026-12-01T10:06:00.000Z',
    };
    expect(AdminNewOrdersSchema.parse(value)).toEqual(value);
  });

  it('allows no newest order when nothing is new', () => {
    expect(
      AdminNewOrdersSchema.safeParse({
        count: 0,
        latestAt: null,
        serverTime: '2026-12-01T10:06:00.000Z',
      }).success,
    ).toBe(true);
  });

  it('rejects a negative count', () => {
    expect(
      AdminNewOrdersSchema.safeParse({
        count: -1,
        latestAt: null,
        serverTime: '2026-12-01T10:06:00.000Z',
      }).success,
    ).toBe(false);
  });
});
