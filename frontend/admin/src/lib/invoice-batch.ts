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
