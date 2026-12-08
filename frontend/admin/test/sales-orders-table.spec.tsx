import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SalesOrderRow, SalesOrdersReport, SalesPeriod } from '@ruvlora/shared';
import { SalesOrdersSection } from '@/components/reports/sales-orders-section';
import { SalesOrdersTable } from '@/components/reports/sales-orders-table';
import {
  SALES_TABLE_DEFAULT,
  parseSalesPeriodUrl,
  parseSalesTableUrl,
  salesOrdersKeys,
  salesPeriodHref,
  salesTableParams,
  salesViewCount,
  type SalesTableState,
} from '@/lib/admin-reports-client';

const zeros = {
  pending: 0,
  confirmed: 0,
  processing: 0,
  shipped: 0,
  delivered: 0,
  returned: 0,
  cancelled: 0,
};

const row = (overrides: Partial<SalesOrderRow> = {}): SalesOrderRow => ({
  id: '11111111-1111-4111-8111-111111111111',
  orderNumber: 'RL-20261205-AB12',
  createdAt: '2026-12-05T04:00:00.000Z',
  customerName: 'Rahim Uddin',
  customerPhone: '01712345678',
  district: 'Dhaka',
  zoneName: 'Inside Dhaka',
  items: [
    {
      productName: 'Rayhaan Lion',
      variantLabel: '100 ml',
      volumeMl: 100,
      sku: 'RAY-LION-100',
      quantity: 2,
      unitPrice: 2800,
      originalUnitPrice: 3000,
      lineTotal: 5600,
    },
    {
      productName: 'Oud Mini',
      variantLabel: null,
      volumeMl: 10,
      sku: 'OUD-10',
      quantity: 1,
      unitPrice: 700,
      originalUnitPrice: null,
      lineTotal: 700,
    },
  ],
  units: 3,
  subtotal: 6300,
  couponCode: 'WINTER10',
  orderDiscount: 630,
  markdownDiscount: 400,
  deliveryCharge: 80,
  total: 5750,
  status: 'confirmed',
  source: 'phone',
  ...overrides,
});

const report = (overrides: Partial<SalesOrdersReport> = {}): SalesOrdersReport => ({
  from: '2026-12-05',
  to: '2026-12-05',
  statuses: ['pending', 'confirmed', 'shipped', 'delivered', 'returned'],
  items: [row(), row({ id: 'o2', orderNumber: 'RL-2', couponCode: null, orderDiscount: 0 })],
  totals: {
    orders: 12,
    units: 30,
    subtotal: 60000,
    orderDiscount: 1200,
    markdownDiscount: 900,
    deliveryCharge: 960,
    total: 59760,
  },
  statusCounts: {
    ...zeros,
    pending: 2,
    confirmed: 5,
    processing: 0,
    shipped: 1,
    delivered: 3,
    returned: 1,
    cancelled: 4,
  },
  statusAmounts: zeros,
  meta: { page: 1, limit: 50, total: 12, totalPages: 1 },
  ...overrides,
});

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const day: SalesPeriod = { kind: 'day', from: '2026-12-05', to: '2026-12-05' };
const now = new Date('2026-12-05T06:00:00.000Z');

describe('sales table URL state', () => {
  const parse = (query: string) => parseSalesTableUrl(new URLSearchParams(query));

  it('defaults to the sales view, page 1, no filters', () => {
    expect(parse('')).toEqual(SALES_TABLE_DEFAULT);
  });

  it('reads view, search, source, zone and page, dropping bad values', () => {
    expect(
      parse('view=lost&q=rahim&source=phone&zone=0b6f0f7e-3c2a-4b8e-9f1a-2d3c4e5f6a7b&page=3'),
    ).toEqual({
      view: 'lost',
      q: 'rahim',
      source: 'phone',
      zoneId: '0b6f0f7e-3c2a-4b8e-9f1a-2d3c4e5f6a7b',
      page: 3,
    });
    expect(parse('view=nope&source=fax&zone=1&page=-2&q=%20%20')).toEqual(SALES_TABLE_DEFAULT);
  });

  it('round-trips through the page URL with the period', () => {
    const table: SalesTableState = { view: 'delivered', q: '0171', source: 'web', page: 2 };
    const href = salesPeriodHref(
      { period: { kind: 'week', from: '2026-11-28', to: '2026-12-04' }, groupBy: 'day', table },
      now,
    );
    expect(href).toBe(
      '/sales/reports?period=week&date=2026-11-28&view=delivered&q=0171&source=web&page=2',
    );
    const search = new URL(href, 'http://x').searchParams;
    expect(parseSalesTableUrl(search)).toEqual(table);
    expect(parseSalesPeriodUrl(search, now).period.kind).toBe('week');
    // Defaults (this month, by day, default table) add nothing.
    const month: SalesPeriod = { kind: 'month', from: '2026-12-01', to: '2026-12-31' };
    expect(
      salesPeriodHref({ period: month, groupBy: 'day', table: SALES_TABLE_DEFAULT }, now),
    ).toBe('/sales/reports');
  });

  it('maps views to statuses and counts', () => {
    const base = { ...SALES_TABLE_DEFAULT };
    expect(salesTableParams(day, base)).toEqual({
      from: '2026-12-05',
      to: '2026-12-05',
      page: 1,
      limit: 50,
    });
    expect(salesTableParams(day, { ...base, view: 'in_progress', q: 'x' }).status).toEqual([
      'confirmed',
      'processing',
      'shipped',
    ]);
    expect(salesTableParams(day, { ...base, view: 'all' }).status).toHaveLength(7);
    const counts = report().statusCounts;
    expect(salesViewCount('sales', counts)).toBe(12);
    expect(salesViewCount('all', counts)).toBe(16);
    expect(salesViewCount('lost', counts)).toBe(5);
  });
});

describe('SalesOrdersTable', () => {
  const html = renderToStaticMarkup(<SalesOrdersTable report={report()} />);
  const body = text(html);

  it('shows the planned columns', () => {
    const headers = [...html.matchAll(/<th[^>]*scope="col"[^>]*>(.*?)<\/th>/g)].map((m) =>
      m[1]!.replace(/<[^>]+>/g, ''),
    );
    expect(headers).toEqual([
      'Date &amp; time',
      'Order ID',
      'Customer',
      'Area',
      'Products',
      'Qty',
      'Subtotal',
      'Discount',
      'Delivery',
      'Total',
      'Status',
      'Source',
    ]);
  });

  it('lists every product line with size and quantity, and links the order', () => {
    expect(body).toContain('Rayhaan Lion');
    expect(body).toContain('100 ml × 2');
    expect(body).toContain('10 ml × 1'); // no label: falls back to the volume
    expect(html).toContain('href="/orders/11111111-1111-4111-8111-111111111111"');
    expect(body).toContain('01712345678');
    expect(body).toContain('Dhaka · Inside Dhaka');
    expect(body).toContain('Phone');
  });

  it('shows the coupon code and the markdown in the discount cell', () => {
    expect(body).toMatch(/−৳630 WINTER10/);
    expect(body).toContain('৳400 markdown');
  });

  it('totals the whole period in the footer, not just the page', () => {
    const footer = text(html.slice(html.indexOf('<tfoot')));
    expect(footer).toContain('12 orders');
    expect(footer).toContain('30');
    expect(footer).toContain('৳60,000');
    expect(footer).toContain('−৳1,200');
    expect(footer).toContain('৳900 markdown');
    expect(footer).toContain('৳960');
    expect(footer).toContain('৳59,760');
  });
});

describe('SalesOrdersSection', () => {
  const render = (seed?: (client: QueryClient) => void, table = SALES_TABLE_DEFAULT) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    seed?.(client);
    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <SalesOrdersSection period={day} table={table} onTableChange={() => {}} />
      </QueryClientProvider>,
    );
  };
  const key = (table = SALES_TABLE_DEFAULT) => salesOrdersKeys.list(salesTableParams(day, table));

  it('shows a skeleton while loading', () => {
    expect(render()).toContain('aria-label="Loading orders"');
  });

  it('shows status tabs with counts and the table', () => {
    const body = text(render((c) => c.setQueryData(key(), report())));
    expect(body).toMatch(/Sales 12/);
    expect(body).toMatch(/Cancelled &amp; Returned 5/);
    expect(body).toContain('RL-20261205-AB12');
  });

  it('names the period when it is empty, and offers to clear filters', () => {
    const empty = report({
      items: [],
      totals: { ...report().totals, orders: 0 },
      meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
    });
    expect(text(render((c) => c.setQueryData(key(), empty)))).toContain(
      'No orders on Sat, 5 Dec 2026',
    );
    const filtered = { ...SALES_TABLE_DEFAULT, q: 'zzz' };
    const body = text(render((c) => c.setQueryData(key(filtered), empty), filtered));
    expect(body).toContain('No matching orders');
    expect(body).toContain('Clear search and filters');
  });

  it('pages 50 at a time', () => {
    const many = report({ meta: { page: 2, limit: 50, total: 120, totalPages: 3 } });
    const table = { ...SALES_TABLE_DEFAULT, page: 2 };
    const body = text(render((c) => c.setQueryData(key(table), many), table));
    expect(body).toContain('51–100 of 120');
    expect(body).toContain('Page 2 of 3');
  });
});
