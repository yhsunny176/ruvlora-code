'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InvoiceDocument } from '@/components/orders/invoice/invoice-document';
import { ThermalReceipt } from '@/components/orders/invoice/thermal-receipt';
import {
  INVOICE_LAYOUT_LABELS,
  readInvoiceLayout,
  writeInvoiceLayout,
  type InvoiceLayout,
} from '@/lib/invoice-batch';
import type { InvoiceView } from '@/lib/invoice-format';
import { cn } from '@/lib/utils';

/** A4 vs 80mm, remembered per device. Starts as A4 so server and client markup match. */
export function useInvoiceLayout(): [InvoiceLayout, (next: InvoiceLayout) => void] {
  const [layout, setLayout] = React.useState<InvoiceLayout>('a4');
  React.useEffect(() => setLayout(readInvoiceLayout()), []);
  const update = React.useCallback((next: InvoiceLayout) => {
    setLayout(next);
    writeInvoiceLayout(next);
  }, []);
  return [layout, update];
}

export interface InvoiceToolbarProps {
  backHref: string;
  backLabel: string;
  layout: InvoiceLayout;
  onLayoutChange: (next: InvoiceLayout) => void;
  canPrint: boolean;
  /** Shown next to the switch, e.g. "12 invoices". */
  summary?: string | undefined;
}

export function InvoiceToolbar({
  backHref,
  backLabel,
  layout,
  onLayoutChange,
  canPrint,
  summary,
}: InvoiceToolbarProps): React.JSX.Element {
  return (
    <div className="invoice-toolbar">
      <Link
        href={backHref}
        className="text-walnut hover:text-espresso inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </Link>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {summary ? <span className="text-walnut text-sm">{summary}</span> : null}
        <div
          role="radiogroup"
          aria-label="Print layout"
          className="bg-linen inline-flex rounded-md p-1"
        >
          {(Object.keys(INVOICE_LAYOUT_LABELS) as InvoiceLayout[]).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={layout === option}
              onClick={() => onLayoutChange(option)}
              className={cn(
                'focus-visible:ring-focus-ring h-8 cursor-pointer rounded-sm px-3 text-sm whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
                layout === option
                  ? 'bg-paper text-espresso font-medium shadow-sm'
                  : 'text-walnut hover:text-espresso',
              )}
            >
              {INVOICE_LAYOUT_LABELS[option]}
            </button>
          ))}
        </div>
        <Button variant="save" size="lg" disabled={!canPrint} onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save as PDF
        </Button>
      </div>
    </div>
  );
}

/** One or more invoices; each starts on a new printed page. */
export function InvoiceStack({
  views,
  layout,
}: {
  views: readonly InvoiceView[];
  layout: InvoiceLayout;
}): React.JSX.Element {
  return (
    <div className="invoice-stack">
      {views.map((view) =>
        layout === 'thermal' ? (
          <ThermalReceipt key={view.number} view={view} />
        ) : (
          <InvoiceDocument key={view.number} view={view} />
        ),
      )}
    </div>
  );
}
