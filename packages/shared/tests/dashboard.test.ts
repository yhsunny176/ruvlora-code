import { describe, it, expect } from 'vitest';
import {
  AdminInventoryLogQuerySchema,
  AdminInventoryQuerySchema,
  DashboardSummaryQuerySchema,
  dashboardRangeDates,
  inventoryChangeLabel,
  inventoryReferenceKind,
  stockLevel,
} from '../src';

describe('stockLevel', () => {
  it('is out at zero or below', () => {
    expect(stockLevel(0, 5)).toBe('out');
    expect(stockLevel(-1, 5)).toBe('out');
  });

  it('is low from 1 up to the threshold', () => {
    expect(stockLevel(1, 5)).toBe('low');
    expect(stockLevel(5, 5)).toBe('low');
  });

  it('is in above the threshold', () => {
    expect(stockLevel(6, 5)).toBe('in');
  });
});

describe('dashboardRangeDates', () => {
  // 2026-12-04 20:30 UTC = 2026-12-05 02:30 in Dhaka
  const now = new Date('2026-12-04T20:30:00.000Z');

  it('uses the Dhaka calendar day for today', () => {
    expect(dashboardRangeDates('today', now)).toEqual({ from: '2026-12-05', to: '2026-12-05' });
  });

  it('yesterday is the previous Dhaka day', () => {
    expect(dashboardRangeDates('yesterday', now)).toEqual({
      from: '2026-12-04',
      to: '2026-12-04',
    });
  });

  it('last N days includes today', () => {
    expect(dashboardRangeDates('7d', now)).toEqual({ from: '2026-11-29', to: '2026-12-05' });
    expect(dashboardRangeDates('10d', now)).toEqual({ from: '2026-11-26', to: '2026-12-05' });
    expect(dashboardRangeDates('30d', now).from).toBe('2026-11-06');
  });
});

describe('query schemas', () => {
  it('dashboard range defaults to today and rejects unknown values', () => {
    expect(DashboardSummaryQuerySchema.parse({}).range).toBe('today');
    expect(DashboardSummaryQuerySchema.safeParse({ range: '1y' }).success).toBe(false);
  });

  it('inventory list defaults to low + out stock and coerces paging', () => {
    const parsed = AdminInventoryQuerySchema.parse({ page: '2' });
    expect(parsed).toEqual({ stock: 'attention', page: 2, limit: 30 });
    expect(AdminInventoryQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});

describe('inventory log helpers', () => {
  it('labels known change types and falls back for unknown ones', () => {
    expect(inventoryChangeLabel('order_reserved')).toBe('Order placed');
    expect(inventoryChangeLabel('damage_writeoff')).toBe('Damaged / write-off');
    expect(inventoryChangeLabel('legacy_sync')).toBe('legacy sync');
  });

  it('works out what the reference id points at', () => {
    expect(inventoryReferenceKind('order_cancelled_restock')).toBe('order');
    expect(inventoryReferenceKind('manual_restock')).toBe('admin');
    expect(inventoryReferenceKind('legacy_sync')).toBeNull();
  });

  it('log query validates the date range and change type', () => {
    expect(AdminInventoryLogQuerySchema.parse({})).toEqual({ page: 1, limit: 30 });
    expect(
      AdminInventoryLogQuerySchema.safeParse({ from: '2026-12-05', to: '2026-12-01' }).success,
    ).toBe(false);
    expect(AdminInventoryLogQuerySchema.safeParse({ changeType: 'nope' }).success).toBe(false);
    expect(AdminInventoryLogQuerySchema.safeParse({ variantId: 'abc' }).success).toBe(false);
  });
});
