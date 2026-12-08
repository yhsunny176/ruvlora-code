import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SalesPeriod, SalesReport, SalesReportMetrics } from '@ruvlora/shared';
import { SalesBreakdownSection } from '@/components/reports/sales-breakdown-section';
import { SalesReportTable } from '@/components/reports/sales-report-table';
import { breakdownGroupBy, breakdownGroups, showsDailyTrend } from '@/lib/admin-reports-client';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const metrics = (overrides: Partial<SalesReportMetrics> = {}): SalesReportMetrics => ({
  deliveredOrders: 2,
  revenue: 5000,
  units: 3,
  averageOrderValue: 2500,
  discount: 100,
  bookedOrders: 1,
  bookedRevenue: 2400,
  returnedOrders: 1,
  rtoRate: 1 / 3,
  ...overrides,
});

const report = (groupBy: SalesReport['groupBy']): SalesReport => ({
  from: '2026-11-01',
  to: '2026-11-02',
  groupBy,
  totals: metrics({ revenue: 5120 }),
  rows:
    groupBy === 'day'
      ? [
          { key: '2026-11-01', label: '2026-11-01', ...metrics() },
          {
            key: '2026-11-02',
            label: '2026-11-02',
            ...metrics({
              deliveredOrders: 0,
              revenue: 0,
              units: 0,
              averageOrderValue: null,
              discount: 0,
              bookedOrders: 0,
              bookedRevenue: 0,
              returnedOrders: 0,
              rtoRate: null,
            }),
          },
        ]
      : [{ key: 'b1', label: 'Lattafa', ...metrics() }],
});

describe('SalesReportTable', () => {
  it('shows days as short dates, a dash for missing averages and a Total row', () => {
    const out = text(renderToStaticMarkup(<SalesReportTable report={report('day')} />));
    expect(out).toContain('1 Nov');
    expect(out).toContain('2 Nov');
    expect(out).toContain('—');
    expect(out).toContain('33.3%');
    expect(out).toContain('Total');
    expect(out).not.toContain('item prices only');
  });

  it('explains that product and brand rows do not add up to the order total', () => {
    const out = text(renderToStaticMarkup(<SalesReportTable report={report('brand')} />));
    expect(out).toContain('Brand');
    expect(out).toContain('Lattafa');
    expect(out).toContain('All orders');
    expect(out).toContain('item prices only');
  });
});

const day: SalesPeriod = { kind: 'day', from: '2026-12-08', to: '2026-12-08' };
const month: SalesPeriod = { kind: 'month', from: '2026-12-01', to: '2026-12-31' };
const twoDays: SalesPeriod = { kind: 'custom', from: '2026-12-07', to: '2026-12-08' };

describe('breakdown grouping by period length', () => {
  it('offers "By day" and the chart only when the period spans 2+ days', () => {
    expect(showsDailyTrend(day)).toBe(false);
    expect(showsDailyTrend({ from: '2026-12-31', to: '2026-12-31' })).toBe(false);
    expect(showsDailyTrend(twoDays)).toBe(true);
    expect(showsDailyTrend(month)).toBe(true);
    expect(breakdownGroups(day)).toEqual(['product', 'brand', 'zone']);
    expect(breakdownGroups(month)).toEqual(['day', 'product', 'brand', 'zone']);
  });

  it('falls back from "By day" to products on a single day', () => {
    expect(breakdownGroupBy(day, 'day')).toBe('product');
    expect(breakdownGroupBy(day, 'zone')).toBe('zone');
    expect(breakdownGroupBy(month, 'day')).toBe('day');
  });
});

describe('SalesBreakdownSection', () => {
  const render = (props: Partial<React.ComponentProps<typeof SalesBreakdownSection>> = {}) =>
    renderToStaticMarkup(
      <SalesBreakdownSection
        groups={breakdownGroups(month)}
        groupBy="day"
        onGroupByChange={() => {}}
        report={report('day')}
        onRetry={() => {}}
        {...props}
      />,
    );

  it('shows the tabs, the Breakdown CSV button and the grouped table', () => {
    const html = render();
    const out = text(html);
    expect(out).toContain('Breakdown');
    expect(out).toContain('Breakdown CSV');
    expect(html).toContain('aria-selected="true"');
    expect(out).toContain('1 Nov');
  });

  it('hides the Day tab when the groups leave it out', () => {
    const html = render({
      groups: breakdownGroups(day),
      groupBy: 'brand',
      report: report('brand'),
    });
    expect(html).not.toMatch(/role="tab"[^>]*>Day</);
    expect(text(html)).toContain('Lattafa');
  });

  it('shows a loading state with the CSV button disabled until the report arrives', () => {
    const html = render({ report: undefined });
    expect(html).toContain('Loading breakdown');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Breakdown CSV/s);
  });

  it('shows an error with a retry button', () => {
    const out = text(render({ report: undefined, error: new Error('API down') }));
    expect(out).toContain('API down');
    expect(out).toContain('Retry');
  });
});
