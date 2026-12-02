'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueries } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import {
  InvoiceStack,
  InvoiceToolbar,
  useInvoiceLayout,
} from '@/components/orders/invoice/invoice-print-shell';
import { adminOrderKeys, getAdminOrder } from '@/lib/admin-orders-client';
import { MAX_BULK_INVOICES, invoiceFileName, parseInvoiceIds } from '@/lib/invoice-batch';
import { buildInvoiceView } from '@/lib/invoice-format';
import { ApiError } from '@/lib/query-client';

function BulkInvoicesContent(): React.JSX.Element {
  const searchParams = useSearchParams();
  const ids = React.useMemo(
    () => parseInvoiceIds(searchParams?.get('ids') ?? null),
    [searchParams],
  );
  const [layout, setLayout] = useInvoiceLayout();

  const queries = useQueries({
    queries: ids.map((id) => ({
      queryKey: adminOrderKeys.detail(id),
      queryFn: () => getAdminOrder(id),
      retry: (count: number, error: unknown) =>
        !(error instanceof ApiError && error.status < 500) && count < 2,
    })),
  });

  const loaded = queries.filter((q) => q.isSuccess).length;
  const failed = queries
    .map((q, i) => ({ id: ids[i] ?? '', error: q.error }))
    .filter((entry) => entry.error);
  const pending = queries.some((q) => q.isPending);
  const views = queries.flatMap((q) => (q.data ? [buildInvoiceView(q.data)] : []));

  return (
    <div className="invoice-screen">
      <InvoiceToolbar
        backHref="/orders"
        backLabel="Back to orders"
        layout={layout}
        onLayoutChange={setLayout}
        canPrint={!pending && views.length > 0}
        fileName={invoiceFileName(
          views.map((v) => v.orderNumber),
          layout,
        )}
        summary={
          pending
            ? `Loading ${loaded} of ${ids.length}…`
            : `${views.length} ${views.length === 1 ? 'invoice' : 'invoices'}`
        }
      />

      {ids.length === 0 ? (
        <p className="bg-paper text-walnut mx-auto max-w-md rounded-lg p-8 text-center text-sm">
          No orders selected. Select orders in All Orders and choose “Print invoices” (up to{' '}
          {MAX_BULK_INVOICES} at a time).
        </p>
      ) : (
        <>
          {failed.length > 0 ? (
            <div
              role="alert"
              className="bg-status-danger-bg text-status-danger-ink mx-auto mb-6 flex max-w-[210mm] gap-2 rounded-md p-3 text-sm print:hidden"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {failed.length} {failed.length === 1 ? 'order' : 'orders'} could not be loaded and
                will not print:{' '}
                {failed
                  .map((f) =>
                    f.error instanceof ApiError && f.error.status === 404
                      ? `${f.id.slice(0, 8)}… (not found)`
                      : `${f.id.slice(0, 8)}…`,
                  )
                  .join(', ')}
              </span>
            </div>
          ) : null}
          {pending && views.length === 0 ? (
            <div
              className="bg-paper mx-auto h-[297mm] w-[210mm] max-w-full animate-pulse rounded-sm"
              role="status"
              aria-label="Loading invoices"
            />
          ) : (
            <InvoiceStack views={views} layout={layout} />
          )}
        </>
      )}
    </div>
  );
}

export default function BulkInvoicesPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={<div className="p-8 text-sm">Loading invoices…</div>}>
      <BulkInvoicesContent />
    </React.Suspense>
  );
}
