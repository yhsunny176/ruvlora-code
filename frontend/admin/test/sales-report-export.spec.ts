import { describe, expect, it, vi } from 'vitest';
import type { SalesOrderRow, SalesOrdersReport, SalesPeriod } from '@ruvlora/shared';
import type { SalesOrdersParams } from '@/lib/admin-reports-client';
import {
  SALES_EXPORT_MAX_ROWS,
  fetchAllSalesOrders,
  salesExportFilename,
  salesOrderExportRows,
  salesSummaryRows,
} from '@/lib/sales-report-export';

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
  id: 'o1',
  orderNumber: 'RL-20261205-AB12',
  // 23:30 UTC on 4 Dec = 05:30 on 5 Dec in Dhaka.
  createdAt: '2026-12-04T23:30:00.000Z',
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

const totals = {
  orders: 2,
  units: 4,
  subtotal: 7000,
  orderDiscount: 630,
  markdownDiscount: 400,
  deliveryCharge: 160,
  total: 6530,
};

const page = (
  items: SalesOrderRow[],
  meta: SalesOrdersReport['meta'],
  overrides: Partial<SalesOrdersReport> = {},
): SalesOrdersReport => ({
  from: '2026-12-01',
  to: '2026-12-31',
  statuses: ['pending', 'confirmed', 'shipped', 'delivered', 'returned'],
  items,
  totals,
  statusCounts: zeros,
  statusAmounts: zeros,
  meta,
  ...overrides,
});

describe('salesOrderExportRows', () => {
  const second = row({
    id: 'o2',
    orderNumber: 'RL-2',
    couponCode: null,
    orderDiscount: 0,
    markdownDiscount: 0,
    district: null,
    zoneName: null,
    items: [row().items[1]!],
    units: 1,
    subtotal: 700,
    total: 780,
    status: 'delivered',
    source: 'web',
  });

  it('has the columns in order', () => {
    const [first] = salesOrderExportRows([row()], totals, 'number');
    expect(Object.keys(first!)).toEqual([
      'Date',
      'Time',
      'Order ID',
      'Customer',
      'Phone',
      'District',
      'Zone',
      'Products',
      'Units',
      'Subtotal',
      'Coupon',
      'Order discount',
      'Markdown',
      'Delivery',
      'Total',
      'Status',
      'Source',
    ]);
  });

  it('maps an order in Dhaka time with joined product lines and split discounts', () => {
    const [first] = salesOrderExportRows([row()], totals, 'number');
    expect(first).toEqual({
      Date: '2026-12-05',
      Time: '5:30 am',
      'Order ID': 'RL-20261205-AB12',
      Customer: 'Rahim Uddin',
      Phone: '01712345678',
      District: 'Dhaka',
      Zone: 'Inside Dhaka',
      Products: 'Rayhaan Lion 100 ml × 2; Oud Mini 10 ml × 1',
      Units: 3,
      Subtotal: 6300,
      Coupon: 'WINTER10',
      'Order discount': 630,
      Markdown: 400,
      Delivery: 80,
      Total: 5750,
      Status: 'Confirmed',
      Source: 'Phone',
    });
  });

  it('leaves blanks for missing area and coupon', () => {
    const [, mapped] = salesOrderExportRows([row(), second], totals, 'number');
    expect(mapped).toMatchObject({ District: '', Zone: '', Coupon: '', 'Order discount': 0 });
  });

  it('ends with a totals row equal to the API totals', () => {
    const rows = salesOrderExportRows([row(), second], totals, 'number');
    expect(rows).toHaveLength(3);
    expect(rows[2]).toMatchObject({
      Date: 'Totals',
      'Order ID': '2 orders',
      Units: 4,
      Subtotal: 7000,
      'Order discount': 630,
      Markdown: 400,
      Delivery: 160,
      Total: 6530,
      Status: '',
    });
  });

  it('formats money as text for the PDF', () => {
    const [first] = salesOrderExportRows([row()], totals, 'text');
    expect(first!.Total).toMatch(/৳\s?5,750/);
    expect(first!.Units).toBe(3);
  });
});

describe('salesSummaryRows', () => {
  it('lists the period, statuses and totals', () => {
    const period: SalesPeriod = { kind: 'month', from: '2026-12-01', to: '2026-12-31' };
    const rows = salesSummaryRows(
      period,
      page([], { page: 1, limit: 100, total: 2, totalPages: 1 }),
    );
    expect(rows).toEqual([
      { Field: 'Period', Value: 'December 2026' },
      { Field: 'From', Value: '2026-12-01' },
      { Field: 'To', Value: '2026-12-31' },
      { Field: 'Statuses', Value: 'Pending, Confirmed, Shipped, Delivered, Returned' },
      { Field: 'Orders', Value: 2 },
      { Field: 'Units', Value: 4 },
      { Field: 'Subtotal', Value: 7000 },
      { Field: 'Order discount', Value: 630 },
      { Field: 'Markdown', Value: 400 },
      { Field: 'Delivery', Value: 160 },
      { Field: 'Total', Value: 6530 },
    ]);
  });
});

describe('salesExportFilename', () => {
  it('names the file after the period', () => {
    expect(salesExportFilename({ kind: 'day', from: '2026-12-05', to: '2026-12-05' })).toBe(
      'ruvlora-sales-2026-12-05',
    );
    expect(salesExportFilename({ kind: 'week', from: '2026-11-28', to: '2026-12-04' })).toBe(
      'ruvlora-sales-2026-11-28_2026-12-04',
    );
    expect(salesExportFilename({ kind: 'month', from: '2026-12-01', to: '2026-12-31' })).toBe(
      'ruvlora-sales-2026-12',
    );
    expect(salesExportFilename({ kind: 'custom', from: '2026-11-01', to: '2026-12-05' })).toBe(
      'ruvlora-sales-2026-11-01_2026-12-05',
    );
    expect(salesExportFilename({ kind: 'custom', from: '2026-12-03', to: '2026-12-03' })).toBe(
      'ruvlora-sales-2026-12-03',
    );
  });
});

describe('fetchAllSalesOrders', () => {
  const base: SalesOrdersParams = {
    from: '2026-12-01',
    to: '2026-12-31',
    status: ['delivered'],
    q: 'rahim',
    page: 3,
    limit: 50,
  };

  it('requests 100 per page with the same filters until the last page', async () => {
    const fetchPage = vi.fn(async (params: SalesOrdersParams) =>
      page(
        params.page === 1
          ? Array.from({ length: 100 }, (_, i) => row({ id: `a${i}` }))
          : [row({ id: 'b' })],
        { page: params.page, limit: 100, total: 101, totalPages: 2 },
      ),
    );
    const result = await fetchAllSalesOrders(base, fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage.mock.calls[0]![0]).toEqual({ ...base, page: 1, limit: 100 });
    expect(fetchPage.mock.calls[1]![0]).toEqual({ ...base, page: 2, limit: 100 });
    expect(result.items).toHaveLength(101);
    expect(result.total).toBe(101);
    expect(result.truncated).toBe(false);
    expect(result.report.totals).toEqual(totals);
  });

  it('stops at the row cap and reports truncation', async () => {
    const total = SALES_EXPORT_MAX_ROWS + 250;
    const totalPages = Math.ceil(total / 100);
    const fetchPage = vi.fn(async (params: SalesOrdersParams) =>
      page(
        Array.from({ length: 100 }, (_, i) => row({ id: `${params.page}-${i}` })),
        { page: params.page, limit: 100, total, totalPages },
      ),
    );
    const result = await fetchAllSalesOrders(base, fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(SALES_EXPORT_MAX_ROWS / 100);
    expect(result.items).toHaveLength(SALES_EXPORT_MAX_ROWS);
    expect(result.total).toBe(total);
    expect(result.truncated).toBe(true);
  });

  it('makes one request when there are no orders', async () => {
    const fetchPage = vi.fn(async () => page([], { page: 1, limit: 100, total: 0, totalPages: 0 }));
    const result = await fetchAllSalesOrders(base, fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(result.items).toEqual([]);
  });
});
