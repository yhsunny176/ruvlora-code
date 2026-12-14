import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/use-admin-session', () => ({ useCan: () => true }));
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminOrderListItem, AdminReturnsSummary } from '@ruvlora/shared';
import { OrdersTable } from '@/components/orders/orders-table';
import { OrderCardList } from '@/components/orders/order-card-list';
import { ReturnsSummaryCards } from '@/components/orders/returns-summary-cards';
import { formatReturnRate, parseReturnsUrl, returnsHref } from '@/lib/returns-summary';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const order: AdminOrderListItem = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  orderNumber: 'RL-20261130-AB12',
  customerName: 'Rahim Uddin',
  customerEmail: null,
  customerPhone: '01712345678',
  items: [{ productName: 'Rayhaan Lion', variantLabel: '100 ml', quantity: 1 }],
  itemCount: 1,
  totalQuantity: 1,
  subtotalAmount: 3500,
  discountTotal: 0,
  deliveryCharge: 80,
  totalAmount: 3580,
  shippingMethod: 'Inside Dhaka',
  status: 'returned',
  source: 'web',
  createdAt: '2026-11-30T04:00:00.000Z',
  reason: 'Refused at door',
};

describe('returns URL helpers', () => {
  it('reads a valid date range and page from the URL', () => {
    expect(parseReturnsUrl(new URLSearchParams('from=2026-11-01&to=2026-11-30&page=2'))).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      page: 2,
    });
  });

  it('drops bad dates, a reversed end and page 1', () => {
    expect(parseReturnsUrl(new URLSearchParams('from=2026-11-05&to=2026-11-01&page=1'))).toEqual({
      from: '2026-11-05',
    });
    expect(parseReturnsUrl(new URLSearchParams('from=nope&page=x'))).toEqual({});
  });

  it('builds the page link', () => {
    expect(returnsHref({})).toBe('/orders/returns');
    expect(returnsHref({ from: '2026-11-01', to: '2026-11-30', page: 3 })).toBe(
      '/orders/returns?from=2026-11-01&to=2026-11-30&page=3',
    );
  });

  it('formats the return rate', () => {
    expect(formatReturnRate(null)).toBe('—');
    expect(formatReturnRate(0.25)).toBe('25%');
    expect(formatReturnRate(1 / 3)).toBe('33.3%');
    expect(formatReturnRate(0)).toBe('0%');
  });
});

describe('Reason column', () => {
  it('adds Reason after Status only when asked', () => {
    const headers = (html: string) =>
      [...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
    const withReason = renderToStaticMarkup(<OrdersTable items={[order]} showReason />);
    expect(headers(withReason).slice(-3)).toEqual(['Status', 'Reason', 'Actions']);
    expect(text(withReason)).toContain('Refused at door');
    expect(headers(renderToStaticMarkup(<OrdersTable items={[order]} />))).not.toContain('Reason');
  });

  it('says when no reason was given (table and cards)', () => {
    const noReason = { ...order, reason: null };
    expect(text(renderToStaticMarkup(<OrdersTable items={[noReason]} showReason />))).toContain(
      'No reason given',
    );
    expect(text(renderToStaticMarkup(<OrderCardList items={[order]} showReason />))).toContain(
      'Reason Refused at door',
    );
  });
});

describe('ReturnsSummaryCards', () => {
  const summary: AdminReturnsSummary = {
    cancelled: 4,
    returned: 2,
    delivered: 6,
    returnRate: 0.25,
    unitsRestocked: 9,
    topReasons: [
      { reason: 'Customer not reachable', count: 3 },
      { reason: 'Refused at door', count: 1 },
    ],
  };

  it('shows counts, the rate with its basis, restocked units and top reasons', () => {
    const out = text(renderToStaticMarkup(<ReturnsSummaryCards summary={summary} />));
    expect(out).toContain('Cancelled 4');
    expect(out).toContain('Returned 2');
    expect(out).toContain('Return rate 25%');
    expect(out).toContain('2 of 8 delivered or returned');
    expect(out).toContain('Units restocked 9');
    expect(out).toContain('Customer not reachable');
  });

  it('renders skeletons while loading and an empty reasons note', () => {
    const loading = renderToStaticMarkup(<ReturnsSummaryCards summary={undefined} />);
    expect(loading).toContain('animate-pulse');
    const empty = text(
      renderToStaticMarkup(
        <ReturnsSummaryCards summary={{ ...summary, topReasons: [], returnRate: null }} />,
      ),
    );
    expect(empty).toContain('No cancellations or returns in this period');
    expect(empty).toContain('Return rate —');
  });
});
