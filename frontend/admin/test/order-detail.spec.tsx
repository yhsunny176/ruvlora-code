import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminOrderDetail } from '@ruvlora/shared';
import { OrderDetail, whatsappNumber } from '@/components/orders/order-detail';
import { AdminQueryProvider } from '@/lib/query-client';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

const order: AdminOrderDetail = {
  id: id(1),
  orderNumber: 'RL-20261130-ZA7G',
  customerName: 'Rahim Uddin',
  customerEmail: null,
  customerPhone: '01712345678',
  itemCount: 1,
  totalQuantity: 2,
  subtotalAmount: 8400,
  discountTotal: 600,
  deliveryCharge: 80,
  totalAmount: 8480,
  shippingMethod: 'Inside Dhaka',
  status: 'confirmed',
  source: 'web',
  createdAt: '2026-11-30T04:00:00.000Z',
  updatedAt: '2026-11-30T05:00:00.000Z',
  deliveryAddress: 'House 1, Road 2, Dhanmondi',
  deliveryCity: 'Dhanmondi',
  deliveryDistrict: 'Dhaka',
  zone: { id: id(2), name: 'Inside Dhaka', charge: 80 },
  paymentMethod: 'COD',
  cancelReason: null,
  adminNotes: 'Please call after 6pm',
  courierNotes: null,
  ipAddress: '103.1.1.1',
  turnstileVerified: true,
  createdBy: null,
  items: [
    {
      id: id(3),
      variantId: id(4),
      productName: 'Lattafa Khamrah Qahwa',
      variantLabel: '100 ml',
      sku: 'PRF-LAT-KHQ-100',
      volumeMl: 100,
      unitPrice: 4200,
      originalUnitPrice: 4500,
      quantity: 2,
      totalPrice: 8400,
      isGift: false,
      image: null,
    },
  ],
  statusHistory: [
    {
      id: id(5),
      fromStatus: 'pending',
      toStatus: 'confirmed',
      note: 'Confirmed with the customer by phone',
      changedByAdminId: id(9),
      changedByName: 'Sani',
      createdAt: '2026-11-30T05:00:00.000Z',
    },
  ],
  phoneHistory: { total: 4, delivered: 1, returned: 1, cancelled: 1 },
};

const render = (o: AdminOrderDetail) =>
  renderToStaticMarkup(
    <AdminQueryProvider>
      <OrderDetail order={o} />
    </AdminQueryProvider>,
  );
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('OrderDetail', () => {
  const html = render(order);
  const t = text(html);

  it('shows items with the struck pre-discount price and the totals', () => {
    expect(t).toContain('100 ml · SKU PRF-LAT-KHQ-100');
    expect(html).toMatch(/line-through[^>]*>৳4,500/);
    expect(t).toContain('− ৳600');
    expect(t).toContain('Delivery (Inside Dhaka) ৳80');
    expect(t).toContain('Cash on Delivery: collect ৳8,480');
  });

  it('marks gift lines with a Gift badge and Free instead of ৳0', () => {
    const gift = {
      ...order.items[0]!,
      id: id(6),
      productName: 'Hawas Decant',
      quantity: 1,
      unitPrice: 0,
      originalUnitPrice: 350,
      totalPrice: 0,
      isGift: true,
    };
    const g = text(render({ ...order, items: [...order.items, gift] }));
    expect(g).toContain('Hawas Decant Gift');
    expect(g).toContain('৳350 Free Free');
    expect(g).not.toContain('৳0 each');
    expect(t).not.toContain('Gift');

    const priced = text(
      render({ ...order, items: [{ ...gift, unitPrice: 200, totalPrice: 200 }] }),
    );
    expect(priced).toContain('Hawas Decant Gift');
    expect(priced).toContain('৳350 ৳200 ৳200');
    expect(priced).not.toContain('Free');
  });

  it('gives call and WhatsApp links and the phone history with a caution', () => {
    expect(html).toContain('href="tel:01712345678"');
    expect(html).toContain('href="https://wa.me/8801712345678"');
    expect(t).toContain('3 earlier orders on this phone');
    expect(t).toContain('Several returned or cancelled orders');
  });

  it('shows the timeline with the admin name and when the order was placed', () => {
    expect(t).toContain('Confirmed with the customer by phone');
    expect(t).toContain('by Sani');
    expect(t).toContain('Order placed');
    expect(t).toContain('by Customer on the website');
  });

  it('fills the notes and says when a phone has no earlier orders', () => {
    expect(html).toContain('Please call after 6pm');
    const first = text(
      render({ ...order, phoneHistory: { total: 1, delivered: 0, returned: 0, cancelled: 0 } }),
    );
    expect(first).toContain('First order from this phone number.');
  });
});

describe('whatsappNumber', () => {
  it('turns local and +880 numbers into the wa.me format', () => {
    expect(whatsappNumber('01712345678')).toBe('8801712345678');
    expect(whatsappNumber('+8801712345678')).toBe('8801712345678');
  });
});
