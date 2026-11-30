/** Most invoices one bulk print page loads (one detail request each). */
export const MAX_BULK_INVOICES = 50;

export type InvoiceLayout = 'a4' | 'thermal';

export const INVOICE_LAYOUT_LABELS: Record<InvoiceLayout, string> = {
  a4: 'A4 invoice',
  thermal: '80mm receipt',
};

export const INVOICE_LAYOUT_STORAGE_KEY = 'ruvlora.admin.invoice-layout';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `?ids=a,b,c` -> valid unique ids in order, at most MAX_BULK_INVOICES. */
export function parseInvoiceIds(value: string | null): string[] {
  if (!value) return [];
  const ids = value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => UUID.test(part));
  return [...new Set(ids)].slice(0, MAX_BULK_INVOICES);
}

const fileSafe = (value: string): string =>
  value
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * File name the browser suggests for "Save as PDF" (taken from the page title):
 * Ruvlora-Invoice-RL-20261130-ZA7G, or Ruvlora-Invoices-<first>-to-<last> for a batch.
 */
export function invoiceFileName(orderNumbers: readonly string[], layout: InvoiceLayout): string {
  const one = layout === 'thermal' ? 'Receipt' : 'Invoice';
  const first = orderNumbers[0];
  const last = orderNumbers[orderNumbers.length - 1];
  if (!first || !last) return `Ruvlora-${one}s`;
  if (orderNumbers.length === 1) return `Ruvlora-${one}-${fileSafe(first)}`;
  return `Ruvlora-${one}s-${fileSafe(first)}-to-${fileSafe(last)}`;
}

export function bulkInvoicesHref(ids: readonly string[]): string {
  return `/orders/invoices?ids=${ids.slice(0, MAX_BULK_INVOICES).join(',')}`;
}

type LayoutStorage = Pick<Storage, 'getItem' | 'setItem'> | null;

const browserStorage = (): LayoutStorage => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null; // storage blocked (private mode, policies)
  }
};

/** The layout last used on this device (A4 by default). */
export function readInvoiceLayout(storage: LayoutStorage = browserStorage()): InvoiceLayout {
  return storage?.getItem(INVOICE_LAYOUT_STORAGE_KEY) === 'thermal' ? 'thermal' : 'a4';
}

export function writeInvoiceLayout(
  layout: InvoiceLayout,
  storage: LayoutStorage = browserStorage(),
): void {
  try {
    storage?.setItem(INVOICE_LAYOUT_STORAGE_KEY, layout);
  } catch {
    // Quota or privacy errors: the choice just isn't remembered.
  }
}
