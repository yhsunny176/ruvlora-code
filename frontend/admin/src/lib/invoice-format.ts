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
  /** Product image URL for the small square thumbnail; null shows an empty frame. */
  image: string | null;
}

export interface InvoiceView {
  /** The order's ID, e.g. RL-20261130-ZA7G. */
  orderNumber: string;
  /** Invoice number derived from the order ID, e.g. INV-20261130-ZA7G. */
  invoiceNumber: string;
  date: string;
  billTo: { name: string; phone: string; email: string | null };
  shipTo: string[];
  delivery: string | null;
  lines: InvoiceLine[];
  /** "3 pieces · 2 products" */
  quantity: string;
  totals: {
    subtotal: string;
    discount: string | null;
    /** What the products cost after every discount: total minus delivery. */
    orderAmount: string;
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

/** One invoice per order, numbered after it: RL-20261130-ZA7G -> INV-20261130-ZA7G. */
export function invoiceNumberFor(orderNumber: string): string {
  return orderNumber.startsWith('RL-') ? `INV-${orderNumber.slice(3)}` : `INV-${orderNumber}`;
}

/** "Dhanmondi, Dhaka"; just the area for older orders without a district, never "Dhaka, Dhaka". */
function areaLine(area: string, district: string | null): string {
  const a = area.trim();
  const d = district?.trim() ?? '';
  if (!d || a.toLowerCase() === d.toLowerCase()) return a;
  return a ? `${a}, ${d}` : d;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Everything the printed invoice shows, already formatted. */
export function buildInvoiceView(order: AdminOrderDetail): InvoiceView {
  const zoneName = order.zone?.name ?? order.shippingMethod;
  const note = order.adminNotes?.trim();
  return {
    orderNumber: order.orderNumber,
    invoiceNumber: invoiceNumberFor(order.orderNumber),
    date: formatInvoiceDate(order.createdAt),
    billTo: {
      name: order.customerName,
      phone: order.customerPhone,
      email: order.customerEmail?.trim() || null,
    },
    shipTo: [order.deliveryAddress, areaLine(order.deliveryCity, order.deliveryDistrict)].filter(
      (line) => line.trim(),
    ),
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
      image: item.image,
    })),
    quantity: `${plural(
      order.items.reduce((sum, item) => sum + item.quantity, 0),
      'piece',
    )} · ${plural(order.items.length, 'product')}`,
    totals: {
      subtotal: formatBdt(order.subtotalAmount),
      discount: order.discountTotal > 0 ? `− ${formatBdt(order.discountTotal)}` : null,
      orderAmount: formatBdt(order.totalAmount - order.deliveryCharge),
      deliveryLabel: zoneName ? `Delivery (${zoneName})` : 'Delivery',
      delivery: formatBdt(order.deliveryCharge),
      total: formatBdt(order.totalAmount),
    },
    note: note ? note : null,
  };
}
