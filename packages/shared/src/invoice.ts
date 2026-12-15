import { z } from 'zod';
import type { AdminOrderDetailSchema } from './schemas/order-admin';
import type { GeneralSettings } from './schemas/site-content';

type AdminOrderDetail = z.infer<typeof AdminOrderDetailSchema>;

/**
 * Everything an invoice needs about one order, in neutral names. The admin builds it from its
 * order detail; the storefront receives it from the API (checkout response, My Orders detail).
 */
export const InvoiceDataSchema = z.object({
  orderNumber: z.string(),
  createdAt: z.string(),
  customerName: z.string(),
  customerPhone: z.string(),
  customerEmail: z.string().nullable(),
  deliveryAddress: z.string(),
  deliveryCity: z.string(),
  deliveryDistrict: z.string().nullable(),
  deliveryZone: z.string().nullable(),
  /** The order note (from checkout or the admin). Courier notes are never on an invoice. */
  note: z.string().nullable(),
  subtotal: z.number(),
  discount: z.number(),
  deliveryCharge: z.number(),
  total: z.number(),
  items: z.array(
    z.object({
      productName: z.string(),
      variantLabel: z.string(),
      sku: z.string(),
      quantity: z.number().int(),
      unitPrice: z.number(),
      originalUnitPrice: z.number().nullable(),
      totalPrice: z.number(),
      image: z.string().nullable(),
      /** Free gift added by the admin (price 0, worth in `originalUnitPrice`). */
      isGift: z.boolean().optional(),
    }),
  ),
});
export type InvoiceData = z.infer<typeof InvoiceDataSchema>;

/**
 * The full order detail in invoice shape. Admin and API (for the storefront) both use this, so
 * the two invoices always show the same data.
 */
export function invoiceDataFromOrder(order: AdminOrderDetail): InvoiceData {
  return {
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    deliveryAddress: order.deliveryAddress,
    deliveryCity: order.deliveryCity,
    deliveryDistrict: order.deliveryDistrict,
    deliveryZone: order.zone?.name ?? order.shippingMethod,
    note: order.adminNotes,
    subtotal: order.subtotalAmount,
    discount: order.discountTotal,
    deliveryCharge: order.deliveryCharge,
    total: order.totalAmount,
    items: order.items.map((item) => ({
      productName: item.productName,
      variantLabel: item.variantLabel,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      originalUnitPrice: item.originalUnitPrice,
      totalPrice: item.totalPrice,
      image: item.image,
      isGift: item.isGift,
    })),
  };
}

/** Marks each printed invoice/receipt so "Save as JPG" can find it with its order number. */
export const INVOICE_IMAGE_ATTRIBUTE = 'data-invoice-order';

/** Store details printed in the invoice header and footer. */
export interface InvoiceStore {
  name: string;
  email: string;
  address: string | null;
}

/** Store details for invoices from Settings > General; the invoice address wins over the shop address. */
export function invoiceStoreFrom(
  general: GeneralSettings | null | undefined,
  fallback: InvoiceStore,
): InvoiceStore {
  if (!general) return fallback;
  return {
    name: general.storeName,
    email: general.supportEmail ?? fallback.email,
    address: general.invoiceAddress ?? general.address ?? fallback.address,
  };
}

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
  /** Gift: prices read "Free" at ৳0 (else the special price); `originalUnitPrice` is its worth. */
  isGift: boolean;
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
  note: string | null;
}

/**
 * Formats an amount in Bangladeshi Taka (BDT): 1250 -> "৳1,250", 1250.5 -> "৳1,250.50"
 * (no decimals unless non-zero).
 */
export function formatBdt(amount: number | string): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(numeric)) {
    return '৳0';
  }
  const hasFraction = Math.abs(numeric % 1) > 0.001;
  const formatted = new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(numeric);
  return `৳${formatted}`;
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

/** Everything the printed invoice shows, already formatted. Same output in admin and storefront. */
export function buildInvoiceView(data: InvoiceData): InvoiceView {
  const zoneName = data.deliveryZone;
  const note = data.note?.trim();
  return {
    orderNumber: data.orderNumber,
    invoiceNumber: invoiceNumberFor(data.orderNumber),
    date: formatInvoiceDate(data.createdAt),
    billTo: {
      name: data.customerName,
      phone: data.customerPhone,
      email: data.customerEmail?.trim() || null,
    },
    shipTo: [data.deliveryAddress, areaLine(data.deliveryCity, data.deliveryDistrict)].filter(
      (line) => line.trim(),
    ),
    delivery: zoneName,
    lines: data.items.map((item, i) => {
      const isGift = item.isGift === true;
      // A gift is "Free" only at ৳0; a gift at a special price shows that price.
      const free = isGift && item.unitPrice === 0;
      return {
        index: i + 1,
        productName: item.productName,
        detail: `${item.variantLabel} · SKU ${item.sku}`,
        quantity: item.quantity,
        unitPrice: free ? 'Free' : formatBdt(item.unitPrice),
        originalUnitPrice:
          item.originalUnitPrice !== null && item.originalUnitPrice > item.unitPrice
            ? formatBdt(item.originalUnitPrice)
            : null,
        amount: free ? 'Free' : formatBdt(item.totalPrice),
        image: item.image,
        isGift,
      };
    }),
    quantity: `${plural(
      data.items.reduce((sum, item) => sum + item.quantity, 0),
      'piece',
    )} · ${plural(data.items.length, 'product')}`,
    totals: {
      subtotal: formatBdt(data.subtotal),
      discount: data.discount > 0 ? `− ${formatBdt(data.discount)}` : null,
      orderAmount: formatBdt(data.total - data.deliveryCharge),
      deliveryLabel: zoneName ? `Delivery (${zoneName})` : 'Delivery',
      delivery: formatBdt(data.deliveryCharge),
      total: formatBdt(data.total),
    },
    note: note ? note : null,
  };
}
