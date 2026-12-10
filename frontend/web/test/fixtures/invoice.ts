import type { InvoiceData } from '@ruvlora/shared';

export const INVOICE_FIXTURE: InvoiceData = {
  orderNumber: 'RL-20261210-AB12',
  createdAt: '2026-12-10T06:00:00.000Z',
  customerName: 'Sadia Islam',
  customerPhone: '01912345678',
  customerEmail: null,
  deliveryAddress: 'House 4, Road 2',
  deliveryCity: 'Mirpur',
  deliveryDistrict: 'Dhaka',
  deliveryZone: 'Inside Dhaka',
  note: 'Call before delivery',
  subtotal: 4500,
  discount: 500,
  deliveryCharge: 70,
  total: 4070,
  items: [
    {
      productName: 'Rayhaan Lion EDP',
      variantLabel: '100 ml',
      sku: 'RL-100',
      quantity: 1,
      unitPrice: 4000,
      originalUnitPrice: 4500,
      totalPrice: 4000,
      image: null,
    },
  ],
};
