'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from 'lucide-react';
import { MAX_BULK_IMPORT_PRODUCTS, type ProductWorkspaceDraft } from '@ruvlora/shared';
import { Button, buttonVariants } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { bulkImportAdminProducts, listBrands } from '@/lib/admin-products-client';
import {
  buildProductImportPlan,
  EXAMPLE_ROW_SKU,
  PRODUCT_CSV_COLUMN_GUIDE,
  PRODUCT_CSV_TEMPLATE_PATH,
  type ProductImportPlan,
} from '@/lib/product-csv-import';
import { cn } from '@/lib/utils';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

interface ImportOutcome {
  created: number;
  failed: Array<{ name: string; error: string }>;
}

type Step =
  | { kind: 'select' }
  | { kind: 'preview'; fileName: string; plan: ProductImportPlan }
  | { kind: 'importing'; done: number; total: number }
  | { kind: 'done'; outcome: ImportOutcome };

const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Request failed';

/** Sends drafts in chunks the API accepts; a failed chunk marks only its own products. */
export async function importInChunks(
  drafts: ProductWorkspaceDraft[],
  onProgress: (done: number) => void,
): Promise<ImportOutcome> {
  const outcome: ImportOutcome = { created: 0, failed: [] };
  for (let start = 0; start < drafts.length; start += MAX_BULK_IMPORT_PRODUCTS) {
    const chunk = drafts.slice(start, start + MAX_BULK_IMPORT_PRODUCTS);
    try {
      const result = await bulkImportAdminProducts(chunk);
      outcome.created += result.created.length;
      outcome.failed.push(...result.failed.map(({ name, error }) => ({ name, error })));
    } catch (error) {
      const reason = errorMessage(error);
      outcome.failed.push(...chunk.map((d) => ({ name: d.name, error: reason })));
    }
    onProgress(Math.min(start + chunk.length, drafts.length));
  }
  return outcome;
}

function IssueTable({ plan }: { plan: ProductImportPlan }): React.JSX.Element | null {
  if (plan.issues.length === 0) return null;
  return (
    <div className="border-ledger max-h-64 overflow-auto rounded-md border">
      <table className="w-full text-left text-xs">
        <thead className="bg-linen text-espresso sticky top-0">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Row
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Product
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Problem
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger divide-y">
          {plan.issues.map((issue, i) => (
            <tr key={i}>
              <td className="text-walnut px-3 py-2 align-top tabular-nums">{issue.row}</td>
              <td className="text-espresso px-3 py-2 align-top">{issue.product}</td>
              <td className="text-status-danger-ink px-3 py-2 align-top">{issue.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ColumnGuide(): React.JSX.Element {
  return (
    <details className="border-ledger rounded-md border">
      <summary className="text-espresso cursor-pointer px-3 py-2 text-sm font-medium">
        How to fill the CSV
      </summary>
      <div className="text-walnut space-y-2 border-t px-3 py-3 text-xs">
        <p>
          One row per size. To add several sizes of one perfume, repeat the{' '}
          <code className="text-espresso">product_name</code> on each row; product details are read
          from the first row that has them. Images are not part of the CSV: products are saved as{' '}
          <strong>drafts</strong>, then you add images in the editor and publish.
        </p>
        <p>
          The example CSV has one filled sample row to show the format. You can leave it in: rows
          with SKU <code className="text-espresso">{EXAMPLE_ROW_SKU}</code> are never imported.
        </p>
        <p>In Excel, save with “CSV UTF-8” so Bangla text and ৳ stay intact.</p>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-[auto_1fr]">
          {PRODUCT_CSV_COLUMN_GUIDE.map(({ column, help }) => (
            <React.Fragment key={column}>
              <dt className="text-espresso font-mono">{column}</dt>
              <dd className="mb-1 sm:mb-0">{help}</dd>
            </React.Fragment>
          ))}
        </dl>
      </div>
    </details>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const queryClient = useQueryClient();
  const [step, setStep] = React.useState<Step>({ kind: 'select' });
  const [readError, setReadError] = React.useState<string | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const brandsQuery = useQuery({ queryKey: ['admin', 'brands'], queryFn: listBrands });

  const readFile = async (file: File): Promise<void> => {
    setReadError(null);
    if (!/\.csv$/i.test(file.name)) {
      setReadError('Choose a .csv file. In Excel use File > Save As > CSV UTF-8.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setReadError('The file is larger than 5 MB. Split it into smaller files.');
      return;
    }
    const brands = brandsQuery.data ?? (await brandsQuery.refetch()).data;
    if (!brands) {
      setReadError('Could not load brands to match the brand column. Check the API and retry.');
      return;
    }
    const plan = buildProductImportPlan(await file.text(), brands);
    setStep({ kind: 'preview', fileName: file.name, plan });
  };

  const runImport = async (plan: ProductImportPlan): Promise<void> => {
    const drafts = plan.products.map((p) => p.payload);
    setStep({ kind: 'importing', done: 0, total: drafts.length });
    const outcome = await importInChunks(drafts, (done) =>
      setStep({ kind: 'importing', done, total: drafts.length }),
    );
    await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    if (outcome.created > 0) {
      toast.success(
        `Imported ${outcome.created} ${outcome.created === 1 ? 'product' : 'products'} as drafts.`,
      );
    }
    setStep({ kind: 'done', outcome });
  };

  const reset = (): void => {
    setReadError(null);
    setStep({ kind: 'select' });
  };

  let body: React.ReactNode;
  let footer: React.ReactNode;

  if (step.kind === 'select') {
    body = (
      <div className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) void readFile(file);
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-4 py-10 text-center transition-colors duration-150',
            dragging ? 'border-btn-blue bg-status-info-bg' : 'border-strong bg-canvas',
          )}
        >
          <FileSpreadsheet className="text-walnut h-9 w-9" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-espresso text-sm font-medium">Drop your CSV file here</p>
            <p className="text-muted text-xs">or choose it from your device (max 5 MB)</p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void readFile(file);
            }}
          />
          <Button variant="primary" size="md" onClick={() => inputRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Choose CSV file
          </Button>
        </div>
        {readError ? (
          <p
            role="alert"
            className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3 py-2 text-xs font-medium"
          >
            {readError}
          </p>
        ) : null}
        <ColumnGuide />
      </div>
    );
    footer = (
      <Button variant="outline" size="md" onClick={onClose}>
        Cancel
      </Button>
    );
  } else if (step.kind === 'preview') {
    const { plan, fileName } = step;
    const ready = plan.products.length;
    const skipped = plan.totalProducts - ready;
    body = plan.fatal ? (
      <p
        role="alert"
        className="border-status-danger-border bg-status-danger-bg text-status-danger-ink rounded-md border px-3 py-2 text-sm"
      >
        {plan.fatal}
      </p>
    ) : (
      <div className="space-y-4">
        <p className="text-walnut text-sm">
          <span className="text-espresso font-medium">{fileName}</span>
        </p>
        <dl className="grid grid-cols-3 gap-3">
          {[
            ['Ready', ready],
            ['Sizes', plan.variantCount],
            ['Skipped', skipped],
          ].map(([label, value]) => (
            <div key={label} className="border-ledger bg-canvas rounded-md border px-3 py-2">
              <dt className="text-muted text-xs">{label}</dt>
              <dd
                className={cn(
                  'text-lg font-semibold tabular-nums',
                  label === 'Skipped' && Number(value) > 0
                    ? 'text-status-danger-ink'
                    : 'text-espresso',
                )}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {plan.exampleRowsSkipped > 0 ? (
          <p className="bg-status-info-bg text-status-info-ink rounded-md px-3 py-2 text-xs">
            {plan.totalProducts === 0
              ? 'This file only has the example row. Replace it with your own products and upload again.'
              : `The example row (SKU ${EXAMPLE_ROW_SKU}) was skipped. It is never imported.`}
          </p>
        ) : null}
        {plan.unknownColumns.length > 0 ? (
          <p className="bg-status-warning-bg text-status-warning-ink flex gap-2 rounded-md px-3 py-2 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Ignored columns: {plan.unknownColumns.join(', ')}. Check the spelling against the
              example CSV.
            </span>
          </p>
        ) : null}
        {skipped > 0 ? (
          <p className="text-walnut text-xs">
            Fix these rows and upload again to add the skipped products. The others can be imported
            now.
          </p>
        ) : null}
        <IssueTable plan={plan} />
        <p className="text-muted text-xs">
          Products are saved as drafts. Add images in the editor, then publish.
        </p>
      </div>
    );
    footer = (
      <>
        <Button variant="outline" size="md" onClick={reset}>
          Choose another file
        </Button>
        <Button
          variant="save"
          size="md"
          disabled={ready === 0}
          onClick={() => void runImport(plan)}
        >
          Import {ready} {ready === 1 ? 'product' : 'products'}
        </Button>
      </>
    );
  } else if (step.kind === 'importing') {
    const percent = step.total ? Math.round((step.done / step.total) * 100) : 0;
    body = (
      <div className="space-y-3 py-6" role="status" aria-live="polite">
        <p className="text-espresso flex items-center gap-2 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Importing {step.done} of {step.total} products…
        </p>
        <div className="bg-linen h-2 overflow-hidden rounded-full">
          <div
            className="bg-btn-purple h-full transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-muted text-xs">Keep this window open until the import finishes.</p>
      </div>
    );
    footer = null;
  } else {
    const { outcome } = step;
    body = (
      <div className="space-y-4">
        <p className="text-espresso flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="text-status-success-ink h-5 w-5" aria-hidden="true" />
          {outcome.created} {outcome.created === 1 ? 'product' : 'products'} imported as drafts
          {outcome.failed.length > 0 ? `, ${outcome.failed.length} failed` : ''}.
        </p>
        {outcome.failed.length > 0 ? (
          <ul className="border-ledger divide-ledger max-h-64 divide-y overflow-auto rounded-md border text-xs">
            {outcome.failed.map((f, i) => (
              <li key={i} className="px-3 py-2">
                <span className="text-espresso font-medium">{f.name}</span>
                <span className="text-status-danger-ink block">{f.error}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-walnut text-xs">
          Next: open each draft, add images on the Media tab, then publish it (or use the Published
          switch in All Products).
        </p>
      </div>
    );
    footer = (
      <>
        <Button variant="outline" size="md" onClick={reset}>
          Import another file
        </Button>
        <Link href="/products?status=draft" className={buttonVariants({ variant: 'save' })}>
          View drafts
        </Link>
      </>
    );
  }

  return (
    <Modal
      title="Bulk upload products"
      description="Create many draft products from one CSV file."
      onClose={onClose}
      locked={step.kind === 'importing'}
      footer={footer}
    >
      {body}
    </Modal>
  );
}

/** "Download Example CSV" and "Bulk Upload CSV" buttons for the Add Product page. */
export function ProductCsvImportActions(): React.JSX.Element {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={PRODUCT_CSV_TEMPLATE_PATH}
        download
        className={buttonVariants({ variant: 'outline', size: 'lg' })}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Download Example CSV
      </a>
      <Button variant="save" size="lg" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4" aria-hidden="true" />
        Bulk Upload CSV
      </Button>
      {open ? <ImportDialog onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
