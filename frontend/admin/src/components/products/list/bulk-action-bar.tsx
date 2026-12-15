'use client';

import * as React from 'react';
import { Download, Eye, EyeOff, Loader2, Trash2, X } from 'lucide-react';
import { EXPORT_FORMAT_LABELS, type ProductExportFormat } from '@/lib/product-export';
import { cn } from '@/lib/utils';

const barButton =
  'inline-flex h-9 items-center gap-2 rounded-md bg-sidebar-surface px-3 text-sm font-medium text-sidebar-ink transition-colors duration-150 hover:bg-sidebar-border focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 cursor-pointer';

export interface BulkActionBarProps {
  count: number;
  busy: boolean;
  canManage: boolean;
  onExport: (format: ProductExportFormat) => void;
  /** Publish/unpublish buttons; omit to hide them. */
  onSetStatus?: ((isActive: boolean) => void) | undefined;
  /** What is selected, for the toolbar label. Default "products". */
  noun?: string | undefined;
  onDelete: () => void;
  onClear: () => void;
}

/** Floating action bar shown while one or more products are selected. */
export function BulkActionBar({
  count,
  busy,
  canManage,
  onExport,
  onSetStatus,
  onDelete,
  onClear,
  noun = 'products',
}: BulkActionBarProps): React.JSX.Element {
  const [exportOpen, setExportOpen] = React.useState(false);
  const exportRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!exportOpen) return;
    const onMouseDown = (event: MouseEvent): void => {
      if (!exportRef.current?.contains(event.target as Node)) setExportOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setExportOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [exportOpen]);

  return (
    <div
      role="toolbar"
      aria-label={`Bulk actions for selected ${noun}`}
      className="bg-sidebar fixed bottom-4 left-1/2 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-2 rounded-lg p-2.5 shadow-lg sm:bottom-6 lg:left-[calc(50%+7.5rem)]"
    >
      <span className="text-sidebar-ink px-2 text-sm font-semibold tabular-nums" aria-live="polite">
        {count} selected
      </span>

      <div ref={exportRef} className="relative">
        <button
          type="button"
          className={barButton}
          disabled={busy}
          aria-haspopup="menu"
          aria-expanded={exportOpen}
          onClick={() => setExportOpen((open) => !open)}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export
        </button>
        {exportOpen ? (
          <div
            role="menu"
            className="bg-paper border-strong absolute bottom-full left-0 mb-2 min-w-32 rounded-md border p-1 shadow-lg"
          >
            {(Object.keys(EXPORT_FORMAT_LABELS) as ProductExportFormat[]).map((format) => (
              <button
                key={format}
                type="button"
                role="menuitem"
                className="text-espresso hover:bg-linen block w-full cursor-pointer rounded-sm px-3 py-1.5 text-left text-sm"
                onClick={() => {
                  setExportOpen(false);
                  onExport(format);
                }}
              >
                {EXPORT_FORMAT_LABELS[format]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {canManage ? (
        <>
          {onSetStatus ? (
            <>
              <button
                type="button"
                className={barButton}
                disabled={busy}
                onClick={() => onSetStatus(true)}
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Publish
              </button>
              <button
                type="button"
                className={barButton}
                disabled={busy}
                onClick={() => onSetStatus(false)}
              >
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                Unpublish
              </button>
            </>
          ) : null}
          <button
            type="button"
            className={cn(barButton, 'hover:bg-btn-red')}
            disabled={busy}
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </button>
        </>
      ) : null}

      {busy ? (
        <Loader2 className="text-sidebar-muted h-4 w-4 animate-spin" aria-label="Working" />
      ) : null}

      <button
        type="button"
        onClick={onClear}
        aria-label="Clear selection"
        className="text-sidebar-muted hover:text-sidebar-ink focus-visible:ring-focus-ring ml-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
