import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SalesOrderRow, SalesOrdersReport, SalesPeriod } from '@ruvlora/shared';
import { SalesOrdersCards } from '@/components/reports/sales-orders-cards';
import { SalesOrdersSection } from '@/components/reports/sales-orders-section';
import { SALES_TABLE_DEFAULT, salesOrdersKeys, salesTableParams } from '@/lib/admin-reports-client';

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
  items: [
    row(),
    row({ id: 'o2', orderNumber: 'RL-2', couponCode: null, orderDiscount: 0, markdownDiscount: 0 }),
  ],
  totals: {
    orders: 12,
    units: 30,
    subtotal: 60000,
    orderDiscount: 1200,
    markdownDiscount: 900,
    deliveryCharge: 960,
    total: 59760,
  },
  statusCounts: { ...zeros, confirmed: 12 },
  statusAmounts: zeros,
  meta: { page: 1, limit: 50, total: 12, totalPages: 1 },
  ...overrides,
});

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const day: SalesPeriod = { kind: 'day', from: '2026-12-05', to: '2026-12-05' };

describe('SalesOrdersCards', () => {
  const html = renderToStaticMarkup(<SalesOrdersCards report={report()} />);
  const plain = text(html);

  it('renders one card per order with a link to the order', () => {
    expect(html.match(/<article/g)).toHaveLength(2);
    expect(html).toContain('href="/orders/11111111-1111-4111-8111-111111111111"');
    expect(plain).toContain('RL-20261205-AB12');
    expect(plain).toContain('RL-2');
  });

  it('shows customer, plain-text phone, area, date and source', () => {
    expect(plain).toContain('Rahim Uddin');
    expect(plain).toContain('01712345678');
    expect(html).not.toContain('tel:');
    expect(plain).toContain('Dhaka · Inside Dhaka');
    expect(plain).toContain('05/12/26');
    expect(plain).toContain('Phone');
  });

  it('lists every product line with size, quantity and line total', () => {
    expect(plain).toContain('Rayhaan Lion');
    expect(plain).toMatch(/100 ml × 2/);
    expect(plain).toContain('5,600');
    expect(plain).toMatch(/10 ml × 1/);
  });

  it('shows the money block with coupon code and markdown', () => {
    expect(plain).toContain('Subtotal');
    expect(plain).toContain('6,300');
    expect(plain).toContain('WINTER10');
    expect(plain).toContain('630');
    expect(plain).toMatch(/400 markdown/);
    expect(plain).toContain('Delivery');
    expect(plain).toContain('5,750');
  });

  it('ends with the whole-period totals from the API', () => {
    expect(plain).toMatch(/Totals · 12 orders/);
    expect(plain).toContain('59,760');
    expect(plain).toContain('60,000');
  });
});

describe('SalesOrdersSection responsive switch', () => {
  it('renders the table from md up and the cards below md', () => {
    const client = new QueryClient();
    client.setQueryData(salesOrdersKeys.list(salesTableParams(day, SALES_TABLE_DEFAULT)), report());
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <SalesOrdersSection period={day} table={SALES_TABLE_DEFAULT} onTableChange={() => {}} />
      </QueryClientProvider>,
    );
    expect(html).toMatch(/class="hidden md:block"[^>]*>\s*<div class="overflow-x-auto">\s*<table/);
    expect(html).toMatch(/class="md:hidden"[^>]*>\s*<ul/);
  });
});
