'use client';

import * as React from 'react';
import Link from 'next/link';
import { FolderOpen, Loader2, Play, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { QueueSummary } from './conversion-queue';

const barButton =
  'inline-flex h-9 items-center gap-2 rounded-md bg-sidebar-surface px-3 text-sm font-medium text-sidebar-ink transition-colors duration-150 hover:bg-sidebar-border focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 cursor-pointer';

export interface ConverterActionBarProps {
  summary: QueueSummary;
  /** Queued files are waiting for "Convert" (auto-convert off or paused). */
  canConvert: boolean;
  busy: boolean;
  onConvertAll: () => void;
  onRetryFailed: () => void;
  onSaveAll: () => void;
  onDiscard: () => void;
  onNewBatch: () => void;
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Floating batch actions, in the All Products bulk-bar style. Discard asks inline first. */
export function ConverterActionBar({
  summary,
  canConvert,
  busy,
  onConvertAll,
  onRetryFailed,
  onSaveAll,
  onDiscard,
  onNewBatch,
}: ConverterActionBarProps): React.JSX.Element {
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);
  const working = summary.inFlight + summary.pending;
  const unsaved = summary.converted + working + summary.failed;
  const allSaved = summary.saved > 0 && unsaved === 0;

  React.useEffect(() => {
    if (unsaved === 0) setConfirmDiscard(false);
  }, [unsaved]);

  const ready = summary.converted + summary.saved;
  let status: string;
  if (allSaved) status = `${plural(summary.saved, 'image')} saved to the library`;
  else if (working > 0) status = `Optimising… ${ready} of ${summary.total} ready`;
  else {
    status = [
      summary.converted > 0 ? `${summary.converted} ready to save` : null,
      summary.saved > 0 ? `${summary.saved} saved` : null,
      summary.failed > 0 ? `${summary.failed} failed` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  return (
    <div
      role="toolbar"
      aria-label="Batch actions"
      className="bg-sidebar fixed inset-x-3 bottom-20 z-40 flex flex-wrap items-center gap-2 rounded-lg p-2.5 shadow-lg sm:inset-x-auto sm:left-1/2 sm:w-max sm:max-w-[calc(100vw-2rem)] sm:-translate-x-1/2 lg:bottom-6 lg:left-[calc(50%+7.5rem)]"
    >
      <span className="text-sidebar-ink w-full px-2 text-sm font-semibold tabular-nums sm:w-auto">
        {status}
      </span>

      {confirmDiscard ? (
        <>
          <span className="text-sidebar-ink text-sm">
            Delete {plural(unsaved, 'unsaved image')}?
          </span>
          <button
            type="button"
            className={cn(barButton, 'bg-btn-red hover:bg-btn-red-hover text-white')}
            disabled={busy}
            onClick={() => {
              setConfirmDiscard(false);
              onDiscard();
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Discard
          </button>
          <button type="button" className={barButton} onClick={() => setConfirmDiscard(false)}>
            Keep
          </button>
        </>
      ) : allSaved ? (
        <>
          <Link href="/media" className={barButton}>
            <FolderOpen className="h-4 w-4" aria-hidden="true" />
            Open library
          </Link>
          <button type="button" className={barButton} onClick={onNewBatch}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New batch
          </button>
        </>
      ) : (
        <>
          {canConvert ? (
            <button type="button" className={barButton} disabled={busy} onClick={onConvertAll}>
              <Play className="h-4 w-4" aria-hidden="true" />
              Convert {plural(summary.pending, 'image')}
            </button>
          ) : null}
          {summary.failed > 0 ? (
            <button type="button" className={barButton} disabled={busy} onClick={onRetryFailed}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retry {summary.failed} failed
            </button>
          ) : null}
          {summary.converted > 0 || working > 0 ? (
            <button
              type="button"
              className={cn(
                barButton,
                'bg-btn-purple hover:bg-btn-purple-hover text-white disabled:opacity-40',
              )}
              disabled={busy || summary.converted === 0}
              onClick={onSaveAll}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save {summary.converted} to Library
            </button>
          ) : null}
          <button
            type="button"
            className={cn(barButton, 'hover:bg-btn-red')}
            disabled={busy || unsaved === 0}
            onClick={() => setConfirmDiscard(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Discard
          </button>
        </>
      )}

      {busy ? (
        <Loader2
          className="text-sidebar-muted h-4 w-4 animate-spin motion-reduce:animate-none"
          aria-label="Working"
        />
      ) : null}
    </div>
  );
}
