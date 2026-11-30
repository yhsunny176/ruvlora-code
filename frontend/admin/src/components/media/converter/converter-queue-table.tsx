'use client';

import * as React from 'react';
import { Columns2, ImageIcon, Loader2, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ConversionItem, ConversionStatus } from './conversion-queue';
import { formatBytes, formatSaving } from './converter-format';

const STATUS_TONES: Record<ConversionStatus, { label: string; chip: string; dot: string }> = {
  queued: { label: 'Queued', chip: 'bg-linen text-walnut', dot: 'bg-walnut' },
  uploading: {
    label: 'Uploading',
    chip: 'bg-status-info-bg text-status-info-ink',
    dot: 'bg-status-info-ink',
  },
  converting: {
    label: 'Converting',
    chip: 'bg-status-info-bg text-status-info-ink',
    dot: 'bg-status-info-ink',
  },
  retrying: {
    label: 'Retrying',
    chip: 'bg-status-warning-bg text-status-warning-ink',
    dot: 'bg-btn-yellow',
  },
  converted: {
    label: 'Converted',
    chip: 'bg-status-success-bg text-status-success-ink',
    dot: 'bg-status-success-ink',
  },
  saved: {
    label: 'In library',
    chip: 'bg-status-success-bg text-status-success-ink',
    dot: 'bg-status-success-ink',
  },
  failed: {
    label: 'Failed',
    chip: 'bg-status-danger-bg text-status-danger-ink',
    dot: 'bg-btn-red',
  },
};

const THUMB_PX = 88; // 44 px at 2x

/**
 * Small preview of a local file, decoded at thumbnail size so 50 large photos never sit in
 * memory at full resolution. Returns null until ready (or where the browser cannot decode).
 */
function useLocalThumbnail(file: File, enabled: boolean): string | null {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!enabled || typeof createImageBitmap !== 'function') return;
    let cancelled = false;
    let created: string | null = null;
    createImageBitmap(file, { resizeWidth: THUMB_PX, resizeQuality: 'medium' })
      .then((bitmap) => {
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
        bitmap.close();
        canvas.toBlob(
          (blob) => {
            if (!blob || cancelled) return;
            created = URL.createObjectURL(blob);
            setUrl(created);
          },
          'image/jpeg',
          0.8,
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [file, enabled]);
  return enabled ? url : null;
}

function StatusCell({ item }: { item: ConversionItem }): React.JSX.Element {
  const tone = STATUS_TONES[item.status];
  const percent = Math.round(item.progress * 100);
  return (
    <div className="xl:min-w-36">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
          tone.chip,
        )}
      >
        {item.status === 'converting' ? (
          <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} aria-hidden="true" />
        )}
        {item.status === 'uploading' ? `${tone.label} ${percent}%` : tone.label}
      </span>
      {item.status === 'uploading' ? (
        <div
          role="progressbar"
          aria-label={`Uploading ${item.file.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="bg-ledger mt-1.5 h-1 w-full overflow-hidden rounded-full"
        >
          <div
            className="bg-btn-blue h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}
      {item.error && (item.status === 'failed' || item.status === 'retrying') ? (
        <p className="text-status-danger-ink mt-1 max-w-56 text-xs leading-snug">{item.error}</p>
      ) : null}
    </div>
  );
}

function QueueRow({
  item,
  onRetry,
  onRemove,
  onCompare,
}: {
  item: ConversionItem;
  onRetry: (clientId: string) => void;
  onRemove: (clientId: string) => void;
  onCompare: (clientId: string) => void;
}): React.JSX.Element {
  const result = item.result;
  const localThumb = useLocalThumbnail(item.file, !result);
  const thumb = result?.thumbnailUrl ?? localThumb;
  const original = result?.originalSizeBytes ?? item.file.size;
  const output = result ? (result.masterSizeBytes ?? result.sizeBytes) : null;
  const saving = output !== null ? formatSaving(original, output) : null;
  const canCompare = item.status === 'converted' || item.status === 'saved';
  const name = item.file.name;

  return (
    <tr className="hover:bg-linen/60 grid grid-cols-4 gap-x-2 gap-y-2.5 px-4 py-3.5 transition-colors duration-150 xl:table-row xl:p-0">
      <td className="col-span-3 min-w-0 xl:py-3 xl:pr-3 xl:pl-4">
        <div className="flex items-center gap-3">
          <div className="bg-linen border-ledger flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border">
            {thumb ? (
              <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <ImageIcon className="text-muted h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <span title={name} className="text-espresso block truncate font-medium xl:max-w-56">
              {name}
            </span>
            <span className="text-muted text-xs tabular-nums">
              {result
                ? `${result.width} × ${result.height}`
                : item.file.type.replace('image/', '').toUpperCase()}
            </span>
          </div>
        </div>
      </td>
      <td className="col-span-4 xl:px-3 xl:py-3 xl:align-top">
        <StatusCell item={item} />
      </td>
      <td className="text-espresso tabular-nums xl:px-3 xl:py-3 xl:text-right">
        <span className="text-muted block text-xs xl:hidden">Original</span>
        {formatBytes(original)}
      </td>
      <td className="text-espresso tabular-nums xl:px-3 xl:py-3 xl:text-right">
        <span className="text-muted block text-xs xl:hidden">WebP</span>
        {output !== null ? formatBytes(output) : '—'}
      </td>
      <td className="xl:px-3 xl:py-3 xl:text-right">
        <span className="text-muted block text-xs xl:hidden">Saved</span>
        {saving ? (
          <span className="bg-status-success-bg text-status-success-ink rounded-sm px-1.5 py-0.5 text-xs font-semibold tabular-nums">
            {saving}
          </span>
        ) : (
          <span className="text-muted">—</span>
        )}
      </td>
      <td className="text-walnut tabular-nums xl:px-3 xl:py-3">
        <span className="text-muted block text-xs xl:hidden">Quality</span>
        {result ? (result.encodeQuality === null ? 'Lossless' : `q${result.encodeQuality}`) : '—'}
      </td>
      <td className="col-start-4 row-start-1 self-start xl:py-3 xl:pr-4 xl:pl-3">
        <div className="flex items-center justify-end gap-1">
          {canCompare ? (
            <button
              type="button"
              onClick={() => onCompare(item.clientId)}
              aria-label={`Compare ${name} before and after`}
              className="text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
            >
              <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Compare</span>
            </button>
          ) : null}
          {item.status === 'failed' ? (
            <button
              type="button"
              onClick={() => onRetry(item.clientId)}
              aria-label={`Retry ${name}`}
              className="text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Retry</span>
            </button>
          ) : null}
          {item.status !== 'saved' ? (
            <button
              type="button"
              onClick={() => onRemove(item.clientId)}
              aria-label={`Remove ${name}`}
              title="Remove from batch"
              className="text-muted hover:bg-status-danger-bg hover:text-status-danger-ink focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </td>
    </tr>
  );
}

export interface ConverterQueueTableProps {
  items: readonly ConversionItem[];
  onRetry: (clientId: string) => void;
  onRemove: (clientId: string) => void;
  onCompare: (clientId: string) => void;
}

/** One row per file: status in words + colour, before/after sizes, savings and quality. */
export function ConverterQueueTable({
  items,
  onRetry,
  onRemove,
  onCompare,
}: ConverterQueueTableProps): React.JSX.Element {
  return (
    <div className="relative xl:overflow-x-auto">
      <table className="block w-full border-collapse text-left text-sm xl:table xl:min-w-[880px]">
        <caption className="sr-only">Images in this batch and their conversion status</caption>
        <thead className="hidden xl:table-header-group">
          <tr className="border-ledger text-espresso border-b text-sm font-semibold">
            <th scope="col" className="py-3.5 pr-3 pl-4">
              Image
            </th>
            <th scope="col" className="px-3 py-3.5">
              Status
            </th>
            <th scope="col" className="px-3 py-3.5 text-right">
              Original
            </th>
            <th scope="col" className="px-3 py-3.5 text-right">
              WebP
            </th>
            <th scope="col" className="px-3 py-3.5 text-right">
              Saved
            </th>
            <th scope="col" className="px-3 py-3.5">
              Quality
            </th>
            <th scope="col" className="py-3.5 pr-4 pl-3 text-right">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-ledger block divide-y xl:table-row-group">
          {items.map((item) => (
            <QueueRow
              key={item.clientId}
              item={item}
              onRetry={onRetry}
              onRemove={onRemove}
              onCompare={onCompare}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
