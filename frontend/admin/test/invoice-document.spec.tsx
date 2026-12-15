import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { InvoiceDocument } from '@/components/orders/invoice/invoice-document';
import { ThermalReceipt } from '@/components/orders/invoice/thermal-receipt';
import type { InvoiceView } from '@/lib/invoice-format';

const view: InvoiceView = {
  orderNumber: 'RL-20261130-ZA7G',
  invoiceNumber: 'INV-20261130-ZA7G',
  date: '30 Nov 2026',
  billTo: { name: 'Nusrat Jahan Chowdhury', phone: '01712345678', email: null },
  shipTo: ['House 12, Road 5, Dhanmondi R/A', 'Dhanmondi'],
  delivery: 'Inside Dhaka',
  lines: [
    {
      index: 1,
      productName: 'Lattafa Khamrah Qahwa',
      detail: '100 ml · SKU PRF-LAT-KHQ-100',
      quantity: 2,
      unitPrice: '৳4,200',
      originalUnitPrice: '৳4,500',
      amount: '৳8,400',
      image: 'https://media.example.com/khamrah.webp',
      isGift: false,
    },
    {
      index: 2,
      productName: 'Rayhaan Lion',
      detail: '50 ml · SKU RL-50',
      quantity: 1,
      unitPrice: 'Free',
      originalUnitPrice: '৳350',
      amount: 'Free',
      image: null,
      isGift: true,
    },
  ],
  quantity: '3 pieces · 2 products',
  totals: {
    subtotal: '৳8,400',
    discount: '− ৳600',
    orderAmount: '৳7,800',
    deliveryLabel: 'Delivery (Inside Dhaka)',
    delivery: '৳80',
    total: '৳7,880',
  },
  note: null,
};

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('InvoiceDocument', () => {
  const html = renderToStaticMarkup(<InvoiceDocument view={view} />);
  const t = text(html);

  it('shows the logo and only the store email (no company name line, no order status)', () => {
    expect(html).toContain('src="/logo/ruvlora-logo-primary.svg"');
    expect(t).toContain('ruvlora.official@gmail.com');
    expect(t).not.toMatch(/order status/i);
    expect(t).not.toMatch(/check the parcel/i);
  });

  it('has no watermark', () => {
    expect(html).not.toContain('watermark');
  });

  it('leads with the key figures: pieces, order amount, delivery and the amount to pay', () => {
    expect(t).toContain('Quantity 3 pieces · 2 products');
    expect(t).toContain('Order amount ৳7,800');
    expect(t).toContain('Delivery (Inside Dhaka) ৳80');
    expect(t).toContain('Amount to pay ৳7,880');
    // The amount to pay comes before the item table.
    expect(t.indexOf('Amount to pay')).toBeLessThan(t.indexOf('Unit price'));
  });

  it('shows a square thumbnail beside each product, or an empty frame without an image', () => {
    expect(html).toContain(
      '<img class="invoice-thumb-img" src="https://media.example.com/khamrah.webp" alt=""/>',
    );
    expect(html.match(/class="invoice-thumb"/g)).toHaveLength(2);
  });

  it('has the invoice header, parties, item line and totals', () => {
    expect(t).toContain('Invoice no. INV-20261130-ZA7G');
    expect(t).toContain('Order ID RL-20261130-ZA7G');
    expect(t).toContain('Bill to Nusrat Jahan Chowdhury 01712345678');
    expect(t).toContain('Ship to House 12, Road 5, Dhanmondi R/A Dhanmondi');
    expect(t).toContain('৳4,500 ৳4,200');
    expect(t).toContain('Total due ৳7,880');
    expect(t).toContain('Please pay ৳7,880 to the delivery person.');
  });

  it('marks a gift line and prices it Free with its worth struck', () => {
    expect(html).toContain('Rayhaan Lion<span class="invoice-gift">Gift</span>');
    expect(t).toContain('৳350 Free Free');
    expect(html.match(/invoice-gift/g)).toHaveLength(1);
  });

  it('warns that the customer pays the return fee', () => {
    expect(t).toContain(
      'Returning the parcel? The return delivery fee must be paid to the courier service or to Ruvlora.',
    );
  });

  it('omits the note block when there is no note and has no signature line', () => {
    expect(t).not.toContain('Note ');
    expect(t).not.toMatch(/signature/i);
  });
});

describe('ThermalReceipt', () => {
  const t = text(
    renderToStaticMarkup(<ThermalReceipt view={{ ...view, note: 'Call after 6pm' }} />),
  );

  it('has the same essentials as the A4 invoice in one column', () => {
    expect(t).toContain('Invoice INV-20261130-ZA7G');
    expect(t).toContain('Order ID RL-20261130-ZA7G');
    expect(t).toContain('2 × ৳4,500 ৳4,200 ৳8,400');
    expect(t).toContain('GIFT: Rayhaan Lion');
    expect(t).toContain('1 × ৳350 Free Free');
    expect(t).toContain('Total due ৳7,880');
    expect(t).toContain('Please pay ৳7,880 to the delivery person.');
    expect(t).toContain(
      'The return delivery fee must be paid to the courier service or to Ruvlora.',
    );
    expect(t).toContain('Note Call after 6pm');
    expect(t).not.toMatch(/order status|signature/i);
  });
});

describe('invoice store details from settings', () => {
  const store = { name: 'Ruvlora BD', email: 'help@example.com', address: 'Dhanmondi, Dhaka' };

  it('prints the saved store name, email and invoice address on both layouts', () => {
    for (const html of [
      renderToStaticMarkup(<InvoiceDocument view={view} store={store} />),
      renderToStaticMarkup(<ThermalReceipt view={view} store={store} />),
    ]) {
      const t = text(html);
      expect(t).toContain('Dhanmondi, Dhaka');
      expect(t).toContain('help@example.com');
      expect(t).toContain('Thank you for choosing Ruvlora BD.');
      expect(t).not.toContain('ruvlora.official@gmail.com');
    }
  });
});
