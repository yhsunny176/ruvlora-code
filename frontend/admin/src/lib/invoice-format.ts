import type { AdminOrderDetail } from '@ruvlora/shared';
import { formatBdt } from './utils';

export interface InvoiceLine {
  index: number;
  productName: string;
  /** "100 ml · Tester · SKU RL-100-T" */
  detail: string;
  quantity: number;
  unitPrice: string;
  /** Pre-discount price, only when the item was actually discounted. */
  originalUnitPrice: string | null;
  amount: string;
}

export interface InvoiceView {
  number: string;
  date: string;
  billTo: { name: string; phone: string; email: string | null };
  shipTo: string[];
  delivery: string | null;
  lines: InvoiceLine[];
  totals: {
    subtotal: string;
    discount: string | null;
    deliveryLabel: string;
    delivery: string;
    total: string;
  };
  /** The order note (from checkout or the admin). Courier notes are never printed. */
  note: string | null;
}

const invoiceDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "1 Dec 2026", the calendar day in Bangladesh. */
export function formatInvoiceDate(iso: string): string {
  return invoiceDateFormatter.format(new Date(iso));
}

/** Everything the printed invoice shows, already formatted. */
export function buildInvoiceView(order: AdminOrderDetail): InvoiceView {
  const zoneName = order.zone?.name ?? order.shippingMethod;
  const note = order.adminNotes?.trim();
  return {
    number: order.orderNumber,
    date: formatInvoiceDate(order.createdAt),
    billTo: {
      name: order.customerName,
      phone: order.customerPhone,
      email: order.customerEmail?.trim() || null,
    },
    shipTo: [order.deliveryAddress, order.deliveryCity].filter((line) => line.trim()),
    delivery: zoneName,
    lines: order.items.map((item, i) => ({
      index: i + 1,
      productName: item.productName,
      detail: `${item.variantLabel} · SKU ${item.sku}`,
      quantity: item.quantity,
      unitPrice: formatBdt(item.unitPrice),
      originalUnitPrice:
        item.originalUnitPrice !== null && item.originalUnitPrice > item.unitPrice
          ? formatBdt(item.originalUnitPrice)
          : null,
      amount: formatBdt(item.totalPrice),
    })),
    totals: {
      subtotal: formatBdt(order.subtotalAmount),
      discount: order.discountTotal > 0 ? `− ${formatBdt(order.discountTotal)}` : null,
      deliveryLabel: zoneName ? `Delivery (${zoneName})` : 'Delivery',
      delivery: formatBdt(order.deliveryCharge),
      total: formatBdt(order.totalAmount),
    },
    note: note ? note : null,
  };
}
