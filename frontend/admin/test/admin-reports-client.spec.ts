import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SalesReport } from '@ruvlora/shared';
import {
  dhakaToday,
  getSalesReport,
  parseSalesPeriodUrl,
  parseSalesReportUrl,
  salesRangePreset,
  salesReportFilename,
  salesPeriodHref,
  salesReportHref,
} from '@/lib/admin-reports-client';
import * as queryClient from '@/lib/query-client';

// 2026-11-30 19:30 UTC is already 1 December in Dhaka (UTC+6).
const NOW = new Date('2026-11-30T19:30:00Z');

describe('dhakaToday', () => {
  it('uses the Dhaka calendar day', () => {
    expect(dhakaToday(NOW)).toBe('2026-12-01');
    expect(dhakaToday(new Date('2026-11-30T17:59:00Z'))).toBe('2026-11-30');
  });
});

describe('salesRangePreset', () => {
  it('counts back from today, inclusive', () => {
    expect(salesRangePreset(7, NOW)).toEqual({ from: '2026-11-25', to: '2026-12-01' });
    expect(salesRangePreset(30, NOW)).toEqual({ from: '2026-11-02', to: '2026-12-01' });
  });
});

describe('parseSalesReportUrl', () => {
  it('defaults to the last 30 days grouped by day', () => {
    expect(parseSalesReportUrl(new URLSearchParams(), NOW)).toEqual({
      from: '2026-11-02',
      to: '2026-12-01',
      groupBy: 'day',
    });
  });

  it('keeps a valid range and grouping', () => {
    expect(
      parseSalesReportUrl(new URLSearchParams('from=2026-11-01&to=2026-11-15&groupBy=brand'), NOW),
    ).toEqual({ from: '2026-11-01', to: '2026-11-15', groupBy: 'brand' });
  });

  it('falls back to the default range when the dates are bad, reversed or too long', () => {
    const fallback = { from: '2026-11-02', to: '2026-12-01' };
    for (const qs of [
      'from=nope&to=2026-11-15',
      'from=2026-11-15&to=2026-11-01',
      'from=2025-01-01&to=2026-11-01',
      'from=2026-11-01',
    ]) {
      expect(parseSalesReportUrl(new URLSearchParams(qs), NOW)).toMatchObject(fallback);
    }
  });

  it('ignores an unknown grouping', () => {
    expect(parseSalesReportUrl(new URLSearchParams('groupBy=colour'), NOW).groupBy).toBe('day');
  });
});

describe('salesReportHref', () => {
  it('writes the range and leaves out the default grouping', () => {
    expect(salesReportHref({ from: '2026-11-01', to: '2026-11-30', groupBy: 'day' })).toBe(
      '/sales/reports?from=2026-11-01&to=2026-11-30',
    );
    expect(salesReportHref({ from: '2026-11-01', to: '2026-11-30', groupBy: 'zone' })).toBe(
      '/sales/reports?from=2026-11-01&to=2026-11-30&groupBy=zone',
    );
  });
});

const metrics = {
  deliveredOrders: 1,
  revenue: 1000,
  units: 1,
  averageOrderValue: 1000,
  discount: 0,
  bookedOrders: 0,
  bookedRevenue: 0,
  returnedOrders: 0,
  rtoRate: 0,
};
const report: SalesReport = {
  from: '2026-11-01',
  to: '2026-11-01',
  groupBy: 'day',
  totals: metrics,
  rows: [{ key: '2026-11-01', label: '2026-11-01', ...metrics }],
};

describe('getSalesReport', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks the API for the range and grouping and parses the answer', async () => {
    const fetchSpy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue(report);
    await expect(
      getSalesReport({ from: '2026-11-01', to: '2026-11-01', groupBy: 'product' }),
    ).resolves.toEqual(report);
    expect(fetchSpy).toHaveBeenCalledWith(
      '/admin/reports/sales?from=2026-11-01&to=2026-11-01&groupBy=product',
    );
  });

  it('rejects an answer in the wrong shape', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({ rows: 'x' });
    await expect(
      getSalesReport({ from: '2026-11-01', to: '2026-11-01', groupBy: 'day' }),
    ).rejects.toThrow(/sales report/);
  });
});

describe('salesReportFilename', () => {
  it('names the grouping and range', () => {
    expect(salesReportFilename({ ...report, groupBy: 'brand', to: '2026-11-30' })).toBe(
      'ruvlora-sales-by-brand-2026-11-01-to-2026-11-30.csv',
    );
  });
});

describe('sales period URL', () => {
  // Saturday 5 Dec 2026, 02:30 in Dhaka.
  const now = new Date('2026-12-04T20:30:00.000Z');
  const parse = (query: string) => parseSalesPeriodUrl(new URLSearchParams(query), now);

  it('defaults to the current month, grouped by day', () => {
    expect(parse('')).toEqual({
      period: { kind: 'month', from: '2026-12-01', to: '2026-12-31' },
      groupBy: 'day',
    });
  });

  it('reads day, week, month and custom periods', () => {
    expect(parse('period=day&date=2026-12-01').period).toEqual({
      kind: 'day',
      from: '2026-12-01',
      to: '2026-12-01',
    });
    expect(parse('period=week&date=2026-12-01').period).toEqual({
      kind: 'week',
      from: '2026-11-28',
      to: '2026-12-04',
    });
    expect(parse('period=month&month=2026-11').period).toEqual({
      kind: 'month',
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(parse('period=custom&from=2026-11-10&to=2026-11-20&groupBy=brand')).toEqual({
      period: { kind: 'custom', from: '2026-11-10', to: '2026-11-20' },
      groupBy: 'brand',
    });
  });

  it('uses the current week or month when no date is given', () => {
    expect(parse('period=week').period).toMatchObject({ from: '2026-12-05', to: '2026-12-11' });
    expect(parse('period=month').period).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('falls back safely on bad input', () => {
    expect(parse('period=day&date=2026-02-30').period.from).toBe('2026-12-05');
    expect(parse('period=month&month=2026-13').period.from).toBe('2026-12-01');
    expect(parse('period=yearly').period.kind).toBe('month');
    expect(parse('groupBy=nope').groupBy).toBe('day');
    // Reversed custom range is swapped; too long or incomplete falls back to this month.
    expect(parse('period=custom&from=2026-11-20&to=2026-11-10').period).toEqual({
      kind: 'custom',
      from: '2026-11-10',
      to: '2026-11-20',
    });
    expect(parse('period=custom&from=2024-01-01&to=2026-12-01').period.kind).toBe('month');
    expect(parse('period=custom&from=2026-11-20').period.kind).toBe('month');
  });

  it('builds hrefs that parse back to the same state', () => {
    const cases = [
      'period=day&date=2026-12-01',
      'period=week&date=2026-11-28',
      'period=month&month=2026-11',
      'period=custom&from=2026-11-10&to=2026-11-20&groupBy=zone',
    ];
    for (const query of cases) {
      const state = parse(query);
      const href = salesPeriodHref(state, now);
      expect(href).toBe(`/sales/reports?${query}`);
      expect(parseSalesPeriodUrl(new URL(href, 'http://x').searchParams, now)).toEqual(state);
    }
  });

  it('this month, by day is the bare page URL; today needs the period in the URL', () => {
    expect(salesPeriodHref(parse(''), now)).toBe('/sales/reports');
    const today = parse('period=day');
    expect(today.period).toEqual({ kind: 'day', from: '2026-12-05', to: '2026-12-05' });
    expect(salesPeriodHref(today, now)).toBe('/sales/reports?period=day&date=2026-12-05');
  });
});
