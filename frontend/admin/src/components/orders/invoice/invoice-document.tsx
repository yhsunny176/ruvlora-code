import * as React from 'react';
import { InvoiceDocument as SharedInvoiceDocument } from '@ruvlora/shared/invoice-document';
import type { InvoiceStore, InvoiceView } from '@ruvlora/shared';

/** Store details printed on invoices until Settings > General is saved. */
export const INVOICE_STORE: InvoiceStore = {
  name: 'Ruvlora',
  email: process.env.NEXT_PUBLIC_STORE_EMAIL?.trim() || 'ruvlora.official@gmail.com',
  address: null,
};

export interface InvoiceProps {
  view: InvoiceView;
  store?: InvoiceStore | undefined;
}

/** The shared A4 invoice (same file the storefront prints), with the admin's store fallback. */
export function InvoiceDocument({ view, store = INVOICE_STORE }: InvoiceProps): React.JSX.Element {
  return <SharedInvoiceDocument view={view} store={store} />;
}
