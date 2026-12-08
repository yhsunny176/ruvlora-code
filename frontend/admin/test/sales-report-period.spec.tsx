import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SalesOrdersReport } from '@ruvlora/shared';
import { SalesPeriodBar } from '@/components/reports/sales-period-bar';
import { SalesReportKpis } from '@/components/reports/sales-report-kpis';
import { getSalesOrders, salesOrdersSearch } from '@/lib/admin-reports-client';
import { compareValues, summarizeSales } from '@/lib/sales-summary';
import * as queryClient from '@/lib/query-client';

const zeros = {
  pending: 0,
  confirmed: 0,
  processing: 0,
  shipped: 0,
  delivered: 0,
  returned: 0,
  cancelled: 0,
};

const report = (overrides: Partial<SalesOrdersReport> = {}): SalesOrdersReport => ({
  from: '2026-11-29',
  to: '2026-12-05',
  statuses: ['pending', 'confirmed', 'shipped', 'delivered', 'returned'],
  items: [],
  totals: {
    orders: 10,
    units: 14,
    subtotal: 40000,
    orderDiscount: 1000,
    markdownDiscount: 3000,
    deliveryCharge: 900,
    total: 39900,
  },
  statusCounts: {
    ...zeros,
    pending: 2,
    confirmed: 3,
    processing: 0,
    delivered: 4,
    returned: 1,
    cancelled: 2,
  },
  statusAmounts: {
    ...zeros,
    pending: 8000,
    confirmed: 12000,
    processing: 0,
    delivered: 16000,
    returned: 3900,
    cancelled: 5000,
  },
  meta: { page: 1, limit: 1, total: 10, totalPages: 10 },
  ...overrides,
});

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

afterEach(() => vi.restoreAllMocks());

describe('compareValues', () => {
  it('shows the direction and percentage vs the previous period', () => {
    expect(compareValues(120, 100)).toEqual({ direction: 'up', percent: 20 });
    expect(compareValues(75, 100)).toEqual({ direction: 'down', percent: 25 });
    expect(compareValues(100, 100)).toEqual({ direction: 'flat', percent: 0 });
  });

  it('has no percentage without a base', () => {
    expect(compareValues(5, 0)).toEqual({ direction: 'up', percent: null });
    expect(compareValues(0, 0)).toEqual({ direction: 'flat', percent: 0 });
    expect(compareValues(5, undefined)).toBeNull();
  });
});

describe('summarizeSales', () => {
  it('builds the four cards and the extra line', () => {
    const summary = summarizeSales(
      report(),
      report({ totals: { ...report().totals, total: 30000 } }),
    );
    // Revenue = goods after all discounts, without delivery charges (subtotal - order discount).
    expect(summary.cards.map((c) => [c.key, c.value])).toEqual([
      ['orders', 10],
      ['revenue', 39000],
      ['discounts', 4000],
      ['collected', 16000],
    ]);
    // Previous: total 30000 - delivery 900 = 29100.
    expect(summary.cards[1]?.change).toEqual({ direction: 'up', percent: 34 });
    // Gross goods value = charged subtotal + markdowns.
    expect(summary.discountShare).toBeCloseTo(4000 / 43000);
    expect(summary.averageOrder).toBe(3900);
    expect(summary.toCollect).toBe(20000); // pending + confirmed + processing + shipped
    expect(summary.extra).toEqual({
      deliveryCharge: 900,
      cancelledOrders: 2,
      cancelledAmount: 5000,
      returnedOrders: 1,
      returnRate: 0.2,
    });
  });

  it('counts processing orders as still to collect', () => {
    const summary = summarizeSales(
      report({ statusAmounts: { ...report().statusAmounts, processing: 2500 } }),
      undefined,
    );
    expect(summary.toCollect).toBe(22500);
  });

  it('copes with an empty period', () => {
    const empty = report({
      totals: {
        ...report().totals,
        orders: 0,
        units: 0,
        subtotal: 0,
        orderDiscount: 0,
        markdownDiscount: 0,
        deliveryCharge: 0,
        total: 0,
      },
      statusCounts: zeros,
      statusAmounts: zeros,
    });
    const summary = summarizeSales(empty, undefined);
    expect(summary.averageOrder).toBeNull();
    expect(summary.discountShare).toBeNull();
    expect(summary.extra.returnRate).toBeNull();
    expect(summary.cards.every((c) => c.change === null)).toBe(true); // previous not loaded
  });
});

describe('getSalesOrders', () => {
  it('sends only the set filters', () => {
    expect(salesOrdersSearch({ from: '2026-12-01', to: '2026-12-05', page: 1, limit: 1 })).toBe(
      '?from=2026-12-01&to=2026-12-05&page=1&limit=1',
    );
    expect(
      salesOrdersSearch({
        from: '2026-12-01',
        to: '2026-12-05',
        status: ['delivered', 'returned'],
        source: 'phone',
        q: ' rahim ',
        page: 2,
        limit: 50,
      }),
    ).toBe(
      '?from=2026-12-01&to=2026-12-05&status=delivered%2Creturned&source=phone&q=rahim&page=2&limit=50',
    );
  });

  it('parses the reply and rejects a bad one', async () => {
    const spy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue(report());
    await expect(
      getSalesOrders({ from: '2026-11-29', to: '2026-12-05', page: 1, limit: 1 }),
    ).resolves.toEqual(report());
    expect(spy).toHaveBeenCalledWith(
      '/admin/reports/sales/orders?from=2026-11-29&to=2026-12-05&page=1&limit=1',
    );
    spy.mockResolvedValue({ items: 'x' });
    await expect(
      getSalesOrders({ from: '2026-11-29', to: '2026-12-05', page: 1, limit: 1 }),
    ).rejects.toThrow(/unexpected format/);
  });
});

describe('SalesPeriodBar', () => {
  const now = new Date('2026-12-04T20:30:00.000Z'); // Sat 5 Dec in Dhaka

  it('marks the active period tab and labels the navigator', () => {
    const html = renderToStaticMarkup(
      <SalesPeriodBar
        period={{ kind: 'week', from: '2026-11-28', to: '2026-12-04' }}
        onChange={() => {}}
        now={now}
      />,
    );
    expect(html.match(/role="tab"/g)).toHaveLength(4);
    expect(html).toMatch(/aria-selected="true"[^>]*>Weekly</);
    expect(text(html)).toContain('Sat 28 Nov – Fri 4 Dec 2026');
    expect(html).toContain('aria-label="Previous week"');
    // Past week: next is allowed, and a jump back to this week is offered.
    expect(html).not.toMatch(/aria-label="Next week"[^>]*disabled/);
    expect(text(html)).toContain('This week');
  });

  it('disables next on the current period and shows dates for custom', () => {
    const today = renderToStaticMarkup(
      <SalesPeriodBar
        period={{ kind: 'day', from: '2026-12-05', to: '2026-12-05' }}
        onChange={() => {}}
        now={now}
      />,
    );
    expect(today).toMatch(
      /disabled=""[^>]*aria-label="Next day"|aria-label="Next day"[^>]*disabled=""/,
    );
    expect(text(today)).not.toContain('Today ');

    const custom = renderToStaticMarkup(
      <SalesPeriodBar
        period={{ kind: 'custom', from: '2026-11-01', to: '2026-11-30' }}
        onChange={() => {}}
        now={now}
      />,
    );
    expect(custom).toContain('value="2026-11-01"');
    expect(custom).toContain('value="2026-11-30"');
  });
});

describe('SalesReportKpis', () => {
  it('shows the cards with comparison text', () => {
    const html = renderToStaticMarkup(
      <SalesReportKpis
        current={report()}
        previous={report({ totals: { ...report().totals, orders: 8 } })}
        periodKind="week"
      />,
    );
    const body = text(html);
    expect(body).toContain('Orders');
    expect(body).toContain('Revenue');
    expect(body).toContain('After discounts, excl. delivery');
    expect(body).toContain('Discounts');
    expect(body).toContain('Collected');
    expect(body).toContain('25% vs last week');
    expect(body).toContain('Cancelled 2');
  });

  it('shows skeletons while loading', () => {
    const html = renderToStaticMarkup(
      <SalesReportKpis current={undefined} previous={undefined} periodKind="day" />,
    );
    expect(html).toContain('aria-busy="true"');
  });
});
