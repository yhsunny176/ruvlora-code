'use client';

import '@ruvlora/shared/invoice.css';
import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { buildInvoiceView, type InvoiceData, type InvoiceStore } from '@ruvlora/shared';
import { InvoiceDocument } from '@ruvlora/shared/invoice-document';
import { fetchMyOrder } from '@/lib/auth-client';
import { loadOrderReceipt } from '@/lib/checkout-client';

/** Built-in store details, same as the admin's, used until Settings > General is saved. */
export const STOREFRONT_INVOICE_STORE: InvoiceStore = {
  name: 'Ruvlora',
  email: process.env.NEXT_PUBLIC_STORE_EMAIL?.trim() || 'ruvlora.official@gmail.com',
  address: null,
};

// The shared invoice CSS reads this font variable; point it at the storefront serif.
const SHEET_STYLE = {
  '--font-invoice-serif': 'var(--font-storefront-serif)',
} as React.CSSProperties;

const BUTTON =
  'inline-flex h-10 items-center justify-center gap-2 rounded-[4px] px-4 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none';

interface InvoiceChrome {
  store: InvoiceStore;
  backHref: string;
  backLabel: string;
}

/** The admin's A4 invoice (same component and styles) with a back link and a print button. */
export function StorefrontInvoice({
  data,
  store,
  backHref,
  backLabel,
}: InvoiceChrome & { data: InvoiceData }): React.JSX.Element {
  return (
    <div className="invoice-screen" style={SHEET_STYLE}>
      <div className="invoice-toolbar">
        <Link href={backHref} className={`${BUTTON} text-brand hover:bg-surface-subtle`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel}
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className={`${BUTTON} bg-brand hover:bg-primary cursor-pointer text-white`}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save as PDF
        </button>
      </div>
      <InvoiceDocument view={buildInvoiceView(data)} store={store} />
    </div>
  );
}

/** Shown when this browser has no invoice for the order (other device, or the receipt expired). */
export function InvoiceUnavailable({
  backHref,
  backLabel,
}: Omit<InvoiceChrome, 'store'>): React.JSX.Element {
  return (
    <div role="status" className="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
      <h1 className="text-brand text-lg font-semibold">Invoice not available here</h1>
      <p className="text-secondary text-sm leading-relaxed">
        The invoice opens in the browser you ordered from. If you were signed in, find it under My
        Orders.
      </p>
      <Link href={backHref} className={`${BUTTON} text-brand border-hairline border`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </Link>
    </div>
  );
}

/** Guest-friendly: the invoice comes from the checkout response saved in this browser session. */
export function OrderSuccessInvoice({
  orderNumber,
  store,
}: {
  orderNumber: string;
  store: InvoiceStore;
}): React.JSX.Element | null {
  const [invoice, setInvoice] = React.useState<InvoiceData | null | undefined>(undefined);
  React.useEffect(() => {
    setInvoice(loadOrderReceipt(orderNumber)?.invoice ?? null);
  }, [orderNumber]);

  const back = {
    backHref: `/order-success/${encodeURIComponent(orderNumber)}`,
    backLabel: 'Back to order',
  };
  if (invoice === undefined) return null;
  if (!invoice) return <InvoiceUnavailable {...back} />;
  return <StorefrontInvoice data={invoice} store={store} {...back} />;
}

/** Signed-in customer: the invoice comes from their My Orders detail (same data as the admin's). */
export function AccountOrderInvoice({
  orderNumber,
  store,
}: {
  orderNumber: string;
  store: InvoiceStore;
}): React.JSX.Element | null {
  const [invoice, setInvoice] = React.useState<InvoiceData | null | undefined>(undefined);
  React.useEffect(() => {
    const controller = new AbortController();
    fetchMyOrder(orderNumber, { signal: controller.signal })
      .then((order) => setInvoice(order.invoice ?? null))
      .catch(() => {
        if (!controller.signal.aborted) setInvoice(null);
      });
    return () => controller.abort();
  }, [orderNumber]);

  const back = {
    backHref: `/account/orders/${encodeURIComponent(orderNumber)}`,
    backLabel: 'Back to order',
  };
  if (invoice === undefined) return null;
  if (!invoice) return <InvoiceUnavailable {...back} />;
  return <StorefrontInvoice data={invoice} store={store} {...back} />;
}
