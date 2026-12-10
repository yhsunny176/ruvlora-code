import type { Metadata } from 'next';
import { invoiceStoreFrom } from '@ruvlora/shared';
import {
  AccountOrderInvoice,
  STOREFRONT_INVOICE_STORE,
} from '@/components/invoice/storefront-invoice';
import { fetchSiteContent } from '@/lib/site-content';

export const metadata: Metadata = {
  title: 'Invoice',
  robots: { index: false, follow: false },
};

export default async function AccountOrderInvoicePage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}): Promise<React.JSX.Element> {
  const { orderNumber } = await params;
  let decoded = orderNumber;
  try {
    decoded = decodeURIComponent(orderNumber);
  } catch {
    // keep the raw segment
  }
  const store = invoiceStoreFrom((await fetchSiteContent())?.general, STOREFRONT_INVOICE_STORE);
  return <AccountOrderInvoice orderNumber={decoded} store={store} />;
}
