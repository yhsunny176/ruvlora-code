'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ConversionItem } from './conversion-queue';
import { formatBytes, formatSaving } from './converter-format';

type Zoom = 'fit' | 1 | 2;

const ZOOMS: ReadonlyArray<{ value: Zoom; label: string }> = [
  { value: 'fit', label: 'Fit' },
  { value: 1, label: '100%' },
  { value: 2, label: '200%' },
];

const DIVIDER_STEP = 5;

export type CompareKeyAction =
  { type: 'close' } | { type: 'index'; index: number } | { type: 'divider'; divider: number };

/** Keyboard shortcuts: Esc closes, [ / ] switch images, ← / → move the divider. */
export function compareKeyAction(
  key: string,
  at: { index: number; count: number; divider: number },
): CompareKeyAction | null {
  switch (key) {
    case 'Escape':
      return { type: 'close' };
    case '[':
      return at.index > 0 ? { type: 'index', index: at.index - 1 } : null;
    case ']':
      return at.index < at.count - 1 ? { type: 'index', index: at.index + 1 } : null;
    case 'ArrowLeft':
      return { type: 'divider', divider: Math.max(0, at.divider - DIVIDER_STEP) };
    case 'ArrowRight':
      return { type: 'divider', divider: Math.min(100, at.divider + DIVIDER_STEP) };
    default:
      return null;
  }
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export interface CompareDialogProps {
  /** Converted items that can be compared, in table order. */
  items: readonly ConversionItem[];
  index: number;
  /** Local object URL of the original upload (the "before"). */
  originalUrl: (clientId: string) => string | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

function Stat({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-muted text-xs">{label}</dt>
      <dd className="text-espresso truncate text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * Before/after comparison: the original upload and its WebP master in one frame, split by a
 * divider. Zoomed views pan together because both images share one scroll container.
 */
export function CompareDialog({
  items,
  index,
  originalUrl,
  onIndexChange,
  onClose,
}: CompareDialogProps): React.JSX.Element | null {
  const item = items[index];
  const [divider, setDivider] = React.useState(50);
  const [zoom, setZoom] = React.useState<Zoom>('fit');
  // Loaded images by "<clientId>:before|after", so switching images never waits on a stale count.
  const [loadedKeys, setLoadedKeys] = React.useState<ReadonlySet<string>>(() => new Set());
  const markLoaded = React.useCallback((key: string) => {
    setLoadedKeys((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  }, []);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const draggingRef = React.useRef(false);

  // Focus in, lock page scroll, restore focus to whatever opened the dialog.
  React.useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Tab' && panelRef.current) {
        const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
        return;
      }
      // The range input handles its own arrow keys.
      const onRange = (event.target as HTMLElement | null)?.getAttribute?.('type') === 'range';
      if (onRange && event.key.startsWith('Arrow')) return;
      const action = compareKeyAction(event.key, { index, count: items.length, divider });
      if (!action) return;
      event.preventDefault();
      if (action.type === 'close') onClose();
      else if (action.type === 'index') onIndexChange(action.index);
      else setDivider(action.divider);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [index, items.length, divider, onClose, onIndexChange]);

  if (!item?.result) return null;
  const result = item.result;
  const before = originalUrl(item.clientId);
  const after = result.masterUrl ?? result.fullUrl;
  const width = result.masterWidth ?? result.width;
  const height = result.masterHeight ?? result.height;
  const original = result.originalSizeBytes ?? item.file.size;
  const webp = result.masterSizeBytes ?? result.sizeBytes;
  const saving = formatSaving(original, webp);
  const beforeKey = `${item.clientId}:before`;
  const afterKey = `${item.clientId}:after`;
  const ready = loadedKeys.has(afterKey) && (!before || loadedKeys.has(beforeKey));
  // A cached image can finish before React attaches onLoad; check `complete` on mount too.
  const watchLoad = (key: string) => (element: HTMLImageElement | null) => {
    if (element?.complete && element.naturalWidth > 0) markLoaded(key);
  };

  const moveTo = (clientX: number, box: HTMLElement): void => {
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0) return;
    setDivider(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  };

  const canvasStyle: React.CSSProperties =
    zoom === 'fit'
      ? { aspectRatio: `${width} / ${height}`, width: `min(100%, calc(62vh * ${width / height}))` }
      : { width: `${width * zoom}px`, aspectRatio: `${width} / ${height}` };
  const imageStyle: React.CSSProperties = zoom === 2 ? { imageRendering: 'pixelated' } : {};

  const dialog = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center sm:p-4"
    >
      <div className="bg-espresso/60 fixed inset-0" aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        className="bg-paper shadow-popover sm:border-strong relative z-10 flex h-full w-full max-w-6xl flex-col overflow-hidden sm:h-auto sm:max-h-full sm:rounded-lg sm:border"
      >
        <div className="border-ledger bg-linen flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2
              id="compare-dialog-title"
              className="text-espresso truncate text-base font-semibold"
              title={item.file.name}
            >
              {item.file.name}
            </h2>
            <p className="text-walnut text-xs tabular-nums">
              {index + 1} of {items.length}
              <span className="hidden sm:inline"> · Original on the left, WebP on the right</span>
            </p>
          </div>
          <div
            role="group"
            aria-label="Zoom"
            className="bg-paper border-ledger flex rounded-md border p-0.5"
          >
            {ZOOMS.map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={zoom === option.value}
                onClick={() => setZoom(option.value)}
                className={cn(
                  'focus-visible:ring-focus-ring h-8 cursor-pointer rounded-sm px-3 text-xs font-medium focus-visible:ring-2 focus-visible:outline-none',
                  zoom === option.value ? 'bg-sidebar text-white' : 'text-walnut hover:bg-btn-gray',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous image ([)"
              disabled={index === 0}
              onClick={() => onIndexChange(index - 1)}
              className="text-walnut hover:bg-paper hover:text-espresso focus-visible:ring-focus-ring inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next image (])"
              disabled={index === items.length - 1}
              onClick={() => onIndexChange(index + 1)}
              className="text-walnut hover:bg-paper hover:text-espresso focus-visible:ring-focus-ring inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              ref={closeRef}
              type="button"
              aria-label="Close comparison (Esc)"
              onClick={onClose}
              className="text-walnut hover:bg-paper hover:text-espresso focus-visible:ring-focus-ring inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col sm:flex-none">
          <div
            className={cn(
              'bg-btn-gray min-h-0 flex-1 overflow-auto sm:h-[62vh] sm:flex-none',
              zoom === 'fit' && 'flex items-center justify-center',
            )}
          >
            <div
              className={cn(
                'relative shrink-0 touch-none select-none',
                zoom === 'fit' ? 'max-h-full' : 'cursor-ew-resize',
              )}
              style={canvasStyle}
              onPointerDown={(event) => {
                draggingRef.current = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                moveTo(event.clientX, event.currentTarget);
              }}
              onPointerMove={(event) => {
                if (draggingRef.current) moveTo(event.clientX, event.currentTarget);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
            >
              {before ? (
                <img
                  key={beforeKey}
                  ref={watchLoad(beforeKey)}
                  src={before}
                  alt={`Original ${item.file.name}`}
                  draggable={false}
                  onLoad={() => markLoaded(beforeKey)}
                  className="absolute inset-0 h-full w-full object-contain"
                  style={imageStyle}
                />
              ) : null}
              <img
                key={afterKey}
                ref={watchLoad(afterKey)}
                src={after}
                alt={`WebP version of ${item.file.name}`}
                draggable={false}
                onLoad={() => markLoaded(afterKey)}
                className="absolute inset-0 h-full w-full object-contain"
                style={{ ...imageStyle, clipPath: `inset(0 0 0 ${divider}%)` }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.25)]"
                style={{ left: `${divider}%` }}
              >
                <span className="bg-paper border-strong text-espresso absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border shadow-md">
                  <ChevronLeft className="-mr-1 h-3.5 w-3.5" />
                  <ChevronRight className="-ml-1 h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </div>
          <span className="bg-sidebar/80 pointer-events-none absolute top-3 left-3 rounded-sm px-2 py-0.5 text-xs font-medium text-white">
            Original
          </span>
          <span className="bg-sidebar/80 pointer-events-none absolute top-3 right-3 rounded-sm px-2 py-0.5 text-xs font-medium text-white">
            WebP
          </span>
          {!ready ? (
            <div
              role="status"
              className="bg-paper/70 absolute inset-0 flex items-center justify-center gap-2 text-sm"
            >
              <Loader2
                className="text-walnut h-4 w-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Loading both images…
            </div>
          ) : null}
        </div>

        <div className="border-ledger space-y-3 border-t px-4 py-3 sm:px-5">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(divider)}
            onChange={(event) => setDivider(Number(event.target.value))}
            aria-label="Divider position: original on the left, WebP on the right"
            aria-valuetext={`${Math.round(divider)}% original`}
            className="accent-btn-blue h-6 w-full cursor-ew-resize"
          />
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Dimensions" value={`${width} × ${height}`} />
            <Stat label="Original" value={formatBytes(original)} />
            <Stat label="WebP (full size)" value={formatBytes(webp)} />
            <Stat label="Product page copy" value={formatBytes(result.sizeBytes)} />
            <Stat
              label="Quality"
              value={result.encodeQuality === null ? 'Lossless' : `q${result.encodeQuality}`}
            />
            <Stat label="Saved" value={saving ?? '—'} />
          </dl>
          <p className="text-muted hidden text-xs sm:block">
            Drag across the image or use ← → to move the divider · [ ] previous / next image · Esc
            closes
          </p>
        </div>
      </div>
    </div>
  );

  // Rendered into <body> so no transformed/positioned ancestor can shrink the overlay.
  return typeof document === 'undefined' ? dialog : createPortal(dialog, document.body);
}
