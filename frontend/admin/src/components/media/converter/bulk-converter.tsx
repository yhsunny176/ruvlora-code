'use client';

import * as React from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Lock, TriangleAlert, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAdminSession, useCan } from '@/lib/use-admin-session';
import { cn } from '@/lib/utils';
import type { ConvertSettings } from './conversion-runner';
import { CompareDialog } from './compare-dialog';
import { ConverterActionBar } from './converter-action-bar';
import { ConverterDropZone } from './converter-drop-zone';
import { ConverterQueueTable } from './converter-queue-table';
import { ConverterStats } from './converter-stats';
import { useConversionQueue } from './use-conversion-queue';

const DEFAULT_SETTINGS: ConvertSettings = { folder: 'products', assetRole: 'gallery', tags: [] };

const errorText = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Please try again.';

/**
 * Bulk Image Converter: drop up to 50 images, they are optimised to WebP (3 at a time), compare
 * before/after, then save them all to the Media Library or discard them in one click.
 */
export function BulkConverter(): React.JSX.Element {
  const { isLoading } = useAdminSession();
  const isReadOnly = !useCan('media.edit');
  const [settings, setSettings] = React.useState<ConvertSettings>(DEFAULT_SETTINGS);
  const [autoConvert, setAutoConvert] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const queue = useConversionQueue(settings);
  const { state, summary } = queue;
  const hasItems = state.items.length > 0;
  const canConvert = summary.pending > 0 && !queue.isRunning;

  const handleFiles = (files: File[]): void => {
    if (files.length === 0) return;
    const { accepted } = queue.addFiles(files);
    if (accepted > 0 && autoConvert) queue.convertAll();
  };

  const handleSave = async (): Promise<void> => {
    setBusy(true);
    try {
      const saved = await queue.saveAll();
      toast.success(`Saved ${saved} image${saved === 1 ? '' : 's'} to the Media Library`);
    } catch (error) {
      toast.error('Could not save the images', { description: errorText(error) });
    } finally {
      setBusy(false);
    }
  };

  const handleDiscard = async (): Promise<void> => {
    setBusy(true);
    try {
      await queue.discardAll();
      toast.success('Discarded the unsaved images');
    } catch (error) {
      toast.error('Could not discard the images', { description: errorText(error) });
    } finally {
      setBusy(false);
    }
  };

  // Before/after viewer over every image that has a result, in table order.
  const comparable = React.useMemo(
    () =>
      state.items.filter(
        (item) => item.result && (item.status === 'converted' || item.status === 'saved'),
      ),
    [state.items],
  );
  const [compareId, setCompareId] = React.useState<string | null>(null);
  const compareIndex = compareId ? comparable.findIndex((item) => item.clientId === compareId) : -1;
  const handleCompare = (clientId: string): void => setCompareId(clientId);
  const closeCompare = React.useCallback(() => setCompareId(null), []);
  const showCompareAt = React.useCallback(
    (index: number) => setCompareId(comparable[index]?.clientId ?? null),
    [comparable],
  );

  const announcement = hasItems
    ? `${summary.converted + summary.saved} of ${summary.total} optimised` +
      (summary.failed > 0 ? `, ${summary.failed} failed` : '')
    : '';

  return (
    <div
      className={cn(
        'mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-7',
        hasItems && 'pb-44 sm:pb-36 lg:pb-28',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-espresso text-2xl font-bold tracking-tight">Image Converter</h1>
            <Badge variant="neutral">WebP</Badge>
          </div>
          <p className="text-walnut mt-1 text-sm">
            Converts images to WebP at the smallest size that still looks the same.
          </p>
        </div>
        <Link
          href="/media"
          className="bg-paper text-walnut border-strong hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Media Library
        </Link>
      </div>

      {!isLoading && isReadOnly ? (
        <div
          role="status"
          className="border-strong bg-paper flex items-start gap-3 rounded-lg border p-5"
        >
          <Lock className="text-walnut mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-espresso text-sm font-semibold">Read-only access</p>
            <p className="text-walnut mt-0.5 text-sm">
              Only owners and managers can add images. Ask one of them to convert and upload.
            </p>
          </div>
        </div>
      ) : (
        <>
          {hasItems ? <ConverterStats summary={summary} /> : null}

          <ConverterDropZone
            settings={settings}
            autoConvert={autoConvert}
            disabled={busy}
            onSettingsChange={setSettings}
            onAutoConvertChange={setAutoConvert}
            onFiles={handleFiles}
          />

          {state.rejected.length > 0 ? (
            <div
              role="alert"
              className="border-status-warning-border bg-status-warning-bg rounded-lg border p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-status-warning-ink flex items-center gap-2 text-sm font-semibold">
                  <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {state.rejected.length} file{state.rejected.length === 1 ? ' was' : 's were'} not
                  added
                </p>
                <button
                  type="button"
                  onClick={queue.clearRejected}
                  aria-label="Dismiss skipped files"
                  className="text-status-warning-ink hover:bg-paper/60 focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {state.rejected.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="text-espresso">
                    <span className="font-medium">{file.name}</span>
                    <span className="text-walnut"> — {file.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {hasItems ? (
            <div className="border-strong bg-paper overflow-hidden rounded-lg border">
              <ConverterQueueTable
                items={state.items}
                onRetry={queue.retry}
                onRemove={queue.remove}
                onCompare={handleCompare}
              />
            </div>
          ) : null}

          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>

          {compareIndex >= 0 ? (
            <CompareDialog
              items={comparable}
              index={compareIndex}
              originalUrl={queue.originalUrl}
              onIndexChange={showCompareAt}
              onClose={closeCompare}
            />
          ) : null}

          {hasItems ? (
            <ConverterActionBar
              summary={summary}
              canConvert={canConvert}
              busy={busy}
              onConvertAll={queue.convertAll}
              onRetryFailed={queue.retryFailed}
              onSaveAll={() => void handleSave()}
              onDiscard={() => void handleDiscard()}
              onNewBatch={queue.startNewBatch}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
