'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InvoiceDocument } from '@/components/orders/invoice/invoice-document';
import { adminOrderKeys, getAdminOrder } from '@/lib/admin-orders-client';
import { buildInvoiceView } from '@/lib/invoice-format';
import { ApiError } from '@/lib/query-client';

export default function OrderInvoicePage(): React.JSX.Element {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const orderQuery = useQuery({
    queryKey: adminOrderKeys.detail(id),
    queryFn: () => getAdminOrder(id),
    enabled: Boolean(id),
    retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
  });
  const view = React.useMemo(
    () => (orderQuery.data ? buildInvoiceView(orderQuery.data) : null),
    [orderQuery.data],
  );

  // The browser uses the title as the default PDF file name.
  React.useEffect(() => {
    if (view) document.title = `Invoice ${view.number} — Ruvlora`;
  }, [view]);

  return (
    <div className="invoice-screen">
      <div className="invoice-toolbar">
        <Link
          href={id ? `/orders/${id}` : '/orders'}
          className="text-walnut hover:text-espresso inline-flex items-center gap-1.5 text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to order
        </Link>
        <Button variant="save" size="lg" disabled={!view} onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save as PDF
        </Button>
      </div>

      {view ? (
        <InvoiceDocument view={view} />
      ) : orderQuery.isError ? (
        <div className="bg-paper mx-auto flex max-w-md flex-col items-center gap-3 rounded-lg p-8 text-center">
          <p className="text-espresso text-sm font-semibold">
            {orderQuery.error instanceof ApiError && orderQuery.error.status === 404
              ? 'Order not found'
              : 'Couldn’t load this invoice'}
          </p>
          <Button variant="outline" size="sm" onClick={() => void orderQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : (
        <div
          className="bg-paper mx-auto h-[297mm] w-[210mm] max-w-full animate-pulse rounded-sm"
          role="status"
          aria-label="Loading invoice"
        />
      )}
    </div>
  );
}
