import * as fs from 'node:fs';
import * as path from 'node:path';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  formatOrderDate,
  OrderConfirmationView,
} from '@/components/checkout/order-confirmation-view';
import {
  getTrackingStepIndex,
  OrderTrackingPanel,
} from '@/components/checkout/order-tracking-panel';
import type { CheckoutOrderReceipt } from '@/lib/checkout-client';

const SAMPLE_RECEIPT: CheckoutOrderReceipt = {
  orderNumber: 'RUV-20261127-4821',
  status: 'confirmed',
  createdAt: '2026-11-27T12:00:00.000Z',
  isPreviewMode: true,
  currency: 'BDT',
  paymentMethod: 'COD',
  customerName: 'Yeasin',
  customerPhone: '+8801960981042',
  deliveryDistrict: 'Chittagong',
  deliveryCity: 'Cumilla',
  deliveryAddress: 'Flat 5C, House 223, Cantonment',
  deliveryZoneName: 'Outside Dhaka',
  estimatedDeliveryDays: '3–5 Days',
  invoice: null,
  items: [
    {
      id: 'french-avenue-liquid-brun:100',
      name: 'French Avenue Liquid Brun',
      brand: 'French Avenue',
      concentration: 'Eau de Parfum',
      sizeMl: 100,
      quantity: 1,
      unitPriceBdt: 2750,
      lineTotalBdt: 2750,
      imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    },
    {
      id: 'rayhaan-lion:100',
      name: 'Rayhaan Lion',
      brand: 'Rayhaan',
      concentration: 'Eau de Parfum',
      sizeMl: 100,
      quantity: 1,
      unitPriceBdt: 3150,
      lineTotalBdt: 3150,
      imageSrc: '/products/product-rayhaan-lion.webp',
    },
  ],
  breakdown: {
    itemCount: 2,
    subtotal: 5900,
    discount: 0,
    deliveryCharge: 150,
    total: 6050,
  },
  message: 'Order placed successfully.',
};

describe('OrderConfirmationView & OrderTrackingPanel', () => {
  it('renders the full two-column order confirmation layout with receipt breakdown', () => {
    const html = renderToStaticMarkup(
      React.createElement(OrderConfirmationView, {
        orderNumber: SAMPLE_RECEIPT.orderNumber,
        receipt: SAMPLE_RECEIPT,
        copied: false,
        onCopyOrderNumber: () => {},
        onDownloadInvoice: () => {},
      }),
    );

    expect(html).toContain('Your Order Confirmed');
    expect(html).toContain('Hi, Yeasin');
    expect(html).toContain('Your order has been confirmed and will be shipping soon.');
    expect(html).toContain('Order Date');
    expect(html).toContain('27 Nov, 2026');
    expect(html).toContain('#RUV-20261127-4821');
    expect(html).toContain('Cash On Delivery');
    expect(html).toContain('Total Items');
    expect(html).toContain('>02<');

    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('Rayhaan Lion');
    expect(html).toContain('Variant: Eau de Parfum');
    expect(html).toContain('Size: 100 ml');
    expect(html).toContain('Qty 1');
    expect(html).toContain('Tk. 2,750');
    expect(html).toContain('Tk. 3,150');

    expect(html).toContain('Coupon Discount:');
    expect(html).toContain('Delivery Charge:');
    expect(html).toContain('Tk. 150');
    expect(html).toContain('Subtotal');
    expect(html).toContain('Tk. 5,900');
    expect(html).toContain('Delivery Address');
    expect(html).toContain('Flat 5C, House 223, Cantonment');
    expect(html).toContain('Cumilla, Chittagong');
    expect(html).toContain('Grand Total :');
    expect(html).toContain('BDT 6,050');

    expect(html).toContain('Thank You For Ordering!');
    expect(html).toContain('tel:+8801751832763');
    expect(html).toContain('Track Orders');
    expect(html).toContain('Download Invoice');
  });

  it('formats coupon discount when greater than zero', () => {
    const discountedReceipt: CheckoutOrderReceipt = {
      ...SAMPLE_RECEIPT,
      breakdown: {
        ...SAMPLE_RECEIPT.breakdown,
        discount: 500,
        total: 5550,
      },
    };

    const html = renderToStaticMarkup(
      React.createElement(OrderConfirmationView, {
        orderNumber: discountedReceipt.orderNumber,
        receipt: discountedReceipt,
        copied: true,
        onCopyOrderNumber: () => {},
        onDownloadInvoice: () => {},
      }),
    );

    expect(html).toContain('-Tk. 500');
    expect(html).toContain('BDT 5,550');
    expect(html).toContain('Order number copied to clipboard');
  });

  it('maps order statuses to the 4-stage tracking stepper and marks current step', () => {
    // Pending = not yet confirmed by phone: no step reached (owner flagged the old "Order Confirmed").
    expect(getTrackingStepIndex('pending')).toBe(-1);
    expect(getTrackingStepIndex('confirmed')).toBe(0);
    expect(getTrackingStepIndex('processing')).toBe(1);
    expect(getTrackingStepIndex('packed')).toBe(1);
    expect(getTrackingStepIndex('shipped')).toBe(2);
    expect(getTrackingStepIndex('in_transit')).toBe(2);
    expect(getTrackingStepIndex('delivered')).toBe(3);

    const html = renderToStaticMarkup(
      React.createElement(OrderTrackingPanel, {
        orderNumber: '#RUV-20261127-4821',
        formattedDate: formatOrderDate('2026-11-27T12:00:00.000Z'),
        status: 'shipped',
        onDownloadInvoice: () => {},
      }),
    );

    expect(html).toContain('Order Confirmed');
    expect(html).toContain('Processing');
    expect(html).toContain('Shipped');
    expect(html).toContain('Delivered');
    expect(html).toContain('aria-current="step"');
    expect(html).not.toContain('##RUV-20261127-4821');
    expect(html).toContain('#RUV-20261127-4821');
  });

  it('shows a note instead of a reached step for pending, cancelled and returned orders', () => {
    const panel = (status: string) =>
      renderToStaticMarkup(
        React.createElement(OrderTrackingPanel, {
          orderNumber: 'RL-20261210-AB12',
          formattedDate: '10 Dec, 2026',
          status,
          onDownloadInvoice: () => {},
        }),
      );

    expect(panel('pending')).toContain('Waiting for our confirmation call');
    expect(panel('pending')).not.toContain('aria-current="step"');
    expect(panel('returned')).toContain('Order Returned');
    expect(panel('returned')).not.toContain('aria-current="step"');
    expect(panel('cancelled')).toContain('Order Cancelled');
    expect(panel('confirmed')).toContain('aria-current="step"');
    expect(panel('confirmed')).not.toContain('Waiting for our confirmation call');
  });

  it('renders graceful guest fallback when session receipt is null', () => {
    const html = renderToStaticMarkup(
      React.createElement(OrderConfirmationView, {
        orderNumber: 'RUV-20261127-9999',
        receipt: null,
        copied: false,
        onCopyOrderNumber: () => {},
        onDownloadInvoice: () => {},
      }),
    );

    expect(html).toContain('Your Order Confirmed');
    expect(html).toContain('Hi, Valued Customer');
    expect(html).toContain('#RUV-20261127-9999');
    expect(html).toContain('Cash on Delivery Verification Scheduled');
    expect(html).toContain('href="/shop"');
    expect(html).toContain('Track Orders');
  });

  it('adheres to GEMINI.md rule by avoiding [var(--...)] arbitrary bracket syntax', () => {
    const filesToCheck = [
      path.resolve(process.cwd(), 'src/components/checkout/order-tracking-panel.tsx'),
      path.resolve(process.cwd(), 'src/components/checkout/order-confirmation-view.tsx'),
      path.resolve(process.cwd(), 'src/components/checkout/order-success-client.tsx'),
      path.resolve(process.cwd(), 'src/app/order-success/[orderNumber]/page.tsx'),
    ];

    for (const filePath of filesToCheck) {
      const source = fs.readFileSync(filePath, 'utf8');
      expect(source).not.toMatch(/\[var\(--[^\]]+\)\]/);
    }
  });
});
