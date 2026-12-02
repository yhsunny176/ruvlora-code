import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SalesReport, SalesReportMetrics } from '@ruvlora/shared';
import { SalesReportTable } from '@/components/reports/sales-report-table';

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
