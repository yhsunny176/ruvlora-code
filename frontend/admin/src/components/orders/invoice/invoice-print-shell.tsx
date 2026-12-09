'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, ImageDown, Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { INVOICE_STORE, InvoiceDocument } from '@/components/orders/invoice/invoice-document';
import { ThermalReceipt } from '@/components/orders/invoice/thermal-receipt';
import {
  INVOICE_LAYOUT_LABELS,
  readInvoiceLayout,
  writeInvoiceLayout,
  type InvoiceLayout,
} from '@/lib/invoice-batch';
import {
  adminSettingsKeys,
  fetchGeneralSettings,
  invoiceStoreFrom,
} from '@/lib/admin-settings-client';
import type { InvoiceView } from '@/lib/invoice-format';
import { saveInvoicesAsJpeg } from '@/lib/invoice-image';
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
  /** Suggested PDF file name (the browser takes it from the page title). */
  fileName: string;
}

export function InvoiceToolbar({
  backHref,
  backLabel,
  layout,
  onLayoutChange,
  canPrint,
  summary,
  fileName,
}: InvoiceToolbarProps): React.JSX.Element {
  // Keep the title (= default PDF name) set, also for Ctrl+P; Next.js may reset it on render.
  React.useEffect(() => {
    document.title = fileName;
  });
  const print = (): void => {
    document.title = fileName;
    window.print();
  };
  const [savingImage, setSavingImage] = React.useState(false);
  const saveImage = async (): Promise<void> => {
    setSavingImage(true);
    try {
      const saved = await saveInvoicesAsJpeg(layout);
      toast.success(saved === 1 ? 'Saved the JPG.' : `Saved ${saved} JPG files.`);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? `Could not save the JPG: ${error.message}`
          : 'Could not save the JPG. Try again.',
      );
    } finally {
      setSavingImage(false);
    }
  };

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
        <Button
          variant="outline"
          size="lg"
          disabled={!canPrint || savingImage}
          onClick={() => void saveImage()}
        >
          {savingImage ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImageDown className="h-4 w-4" aria-hidden="true" />
          )}
          Save as JPG
        </Button>
        <Button variant="save" size="lg" disabled={!canPrint} onClick={print}>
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
  // Settings down or unsaved -> the built-in store details, so printing never blocks on it.
  const general = useQuery({
    queryKey: adminSettingsKeys.general,
    queryFn: fetchGeneralSettings,
    staleTime: 5 * 60_000,
  });
  const store = invoiceStoreFrom(general.data, INVOICE_STORE);
  return (
    <div className="invoice-stack">
      {views.map((view) =>
        layout === 'thermal' ? (
          <ThermalReceipt key={view.orderNumber} view={view} store={store} />
        ) : (
          <InvoiceDocument key={view.orderNumber} view={view} store={store} />
        ),
      )}
    </div>
  );
}
