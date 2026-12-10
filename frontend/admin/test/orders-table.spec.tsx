import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminOrderListItem } from '@ruvlora/shared';
import { OrdersTable } from '@/components/orders/orders-table';
import { OrderStatsCards } from '@/components/orders/order-stats-cards';
import { OrdersBulkBar } from '@/components/orders/orders-bulk-bar';

const order: AdminOrderListItem = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  orderNumber: 'RL-20261130-AB12',
  customerName: 'Rahim Uddin',
  customerEmail: null,
  customerPhone: '01712345678',
  items: [
    { productName: 'Rayhaan Lion', variantLabel: '100 ml · Tester', quantity: 2 },
    { productName: 'Khamrah Qahwa', variantLabel: '100 ml', quantity: 1 },
  ],
  itemCount: 2,
  totalQuantity: 3,
  subtotalAmount: 7000,
  discountTotal: 600,
  deliveryCharge: 80,
  totalAmount: 6480,
  shippingMethod: 'Inside Dhaka',
  status: 'pending',
  source: 'phone',
  createdAt: '2026-11-30T04:00:00.000Z',
};

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('OrdersTable', () => {
  const html = renderToStaticMarkup(<OrdersTable items={[order]} />);

  it('has the thirteen requested columns (Source included) in order', () => {
    const headers = [...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
    expect(headers).toEqual([
      'Order ID',
      'Customer',
      'Phone',
      'Source',
      'Fraud Status',
      'Product',
      'Variant',
      'Qty',
      'Total',
      'Discount',
      'Shipping',
      'Status',
      'Actions',
    ]);
  });

  it('shows the first item with a "+N more" toggle and total units', () => {
    const t = text(html);
    expect(t).toContain('Rayhaan Lion');
    expect(t).toContain('100 ml · Tester');
    expect(t).not.toContain('Khamrah Qahwa');
    expect(t).toContain('+1 more');
    expect(html).toContain('title="3 units in total"');
  });

  it('shows money in taka, discount, shipping, status, source and the phone as plain text', () => {
    const t = text(html);
    expect(t).toContain('৳6,480');
    expect(t).toContain('৳600');
    expect(t).toContain('Inside Dhaka');
    expect(t).toContain('Pending');
    expect(t).toContain('Phone');
    expect(t).toContain('01712345678');
    expect(html).not.toContain('tel:');
  });

  it('labels storefront orders as Website', () => {
    const web = renderToStaticMarkup(<OrdersTable items={[{ ...order, source: 'web' }]} />);
    expect(text(web)).toContain('Website');
  });

  it('links the view action to the order page', () => {
    expect(html).toContain(`href="/orders/${order.id}"`);
    expect(html).toContain(`aria-label="View order ${order.orderNumber}"`);
  });

  it('shows "None" when there is no discount', () => {
    const t = text(renderToStaticMarkup(<OrdersTable items={[{ ...order, discountTotal: 0 }]} />));
    expect(t).toContain('None');
  });

  it('offers a fraud "Check" button only with a handler and no usable result', () => {
    const check = async () => undefined;
    expect(text(html)).toContain('Not checked');
    expect(renderToStaticMarkup(<OrdersTable items={[order]} onFraudCheck={check} />)).toContain(
      `aria-label="Run fraud check for ${order.orderNumber}"`,
    );
    const trash = renderToStaticMarkup(
      <OrdersTable items={[order]} mode="trash" onFraudCheck={check} />,
    );
    expect(trash).not.toContain('Run fraud check');
  });
});

describe('OrdersTable actions', () => {
  it('shows View, Invoice and a ⋯ menu on active orders', () => {
    const html = renderToStaticMarkup(<OrdersTable items={[order]} onAction={() => undefined} />);
    expect(html).toContain(`aria-label="More actions for ${order.orderNumber}"`);
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain(`/orders/${order.id}/invoice`);
  });

  it('shows Restore and Delete permanently with the trash date in trash mode', () => {
    const html = renderToStaticMarkup(
      <OrdersTable
        items={[{ ...order, deletedAt: '2026-12-01T06:00:00.000Z' }]}
        mode="trash"
        onAction={() => undefined}
      />,
    );
    const t = text(html);
    expect(html).toContain(`aria-label="Restore order ${order.orderNumber}"`);
    expect(html).toContain(`aria-label="Delete order ${order.orderNumber} permanently"`);
    expect(t).toContain('Trashed 01/12/26, 12:00 pm');
    expect(html).not.toContain('/invoice');
  });
});

describe('status changes from the table', () => {
  const noop = () => undefined;

  it('turns the status chip into a "change status" menu button on active orders', () => {
    const html = renderToStaticMarkup(<OrdersTable items={[order]} onStatusPick={noop} />);
    expect(html).toContain('aria-label="Change status of RL-20261130-AB12 (now Pending)"');
    expect(html).toContain('aria-haspopup="menu"');
  });

  it('keeps a plain chip without the handler and in trash mode', () => {
    expect(renderToStaticMarkup(<OrdersTable items={[order]} />)).not.toContain('Change status');
    expect(
      renderToStaticMarkup(<OrdersTable items={[order]} mode="trash" onStatusPick={noop} />),
    ).not.toContain('Change status');
  });

  it('adds a "Mark as" menu to the bulk bar only when status changes are allowed', () => {
    const withMenu = renderToStaticMarkup(
      <OrdersBulkBar selectedIds={[order.id]} onClear={noop} onMarkStatus={noop} />,
    );
    expect(text(withMenu)).toContain('Mark as');
    expect(withMenu).toContain('aria-label="Mark selected orders as"');
    const withoutMenu = renderToStaticMarkup(
      <OrdersBulkBar selectedIds={[order.id]} onClear={noop} />,
    );
    expect(text(withoutMenu)).not.toContain('Mark as');
  });
});

describe('OrderStatsCards', () => {
  it('shows counts and marks the matching card pressed', () => {
    const html = renderToStaticMarkup(
      <OrderStatsCards
        counts={{
          all: 9,
          pending: 3,
          confirmed: 1,
          processing: 0,
          shipped: 1,
          delivered: 2,
          returned: 1,
          cancelled: 1,
        }}
        isLoading={false}
        activeStatuses={['returned', 'cancelled']}
        onSelect={() => undefined}
      />,
    );
    const t = text(html);
    expect(t).toContain('Total Orders 9');
    expect(t).toContain('Cancelled &amp; Returned 2');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
});
