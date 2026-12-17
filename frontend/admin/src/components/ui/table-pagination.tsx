'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** The page to move to when `page` is past the last one (e.g. after deleting the last page's rows), else null. */
export function clampPage(page: number, totalPages: number | undefined): number | null {
  if (totalPages === undefined) return null;
  const last = Math.max(1, totalPages);
  return page > last ? last : null;
}

/** Moves back to the last page when the current one no longer exists. */
export function useClampPage(
  page: number,
  totalPages: number | undefined,
  onPageChange: (page: number) => void,
): void {
  const target = clampPage(page, totalPages);
  // Latest callback in a ref so an inline lambda does not re-fire the move on every render.
  const onPageChangeRef = React.useRef(onPageChange);
  React.useEffect(() => {
    onPageChangeRef.current = onPageChange;
  });
  React.useEffect(() => {
    if (target !== null) onPageChangeRef.current(target);
  }, [target]);
}

interface TablePaginationProps {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  /** Disables both buttons, e.g. while the next page is loading. */
  busy?: boolean;
  onPageChange: (page: number) => void;
}

/** The "1–20 of 45 · Page 1 of 3" footer under admin tables; renders nothing for one page. */
export function TablePagination({
  page,
  limit,
  total,
  totalPages,
  busy = false,
  onPageChange,
}: TablePaginationProps): React.JSX.Element | null {
  if (totalPages <= 1) return null;
  return (
    <div className="border-ledger text-walnut flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
      <span className="tabular-nums">
        {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1 || busy}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
        <span className="tabular-nums">
          Page {page} of {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages || busy}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
