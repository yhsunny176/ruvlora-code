import * as React from 'react';
import { BadgeCheck, Check, Star, Trash2, X } from 'lucide-react';
import type { AdminReview } from '@ruvlora/shared';
import { Badge } from '@/components/ui/badge';
import { formatListDate } from '@/lib/product-list-format';
import { reviewExcerpt, reviewSourceLabel } from '@/lib/admin-reviews-client';
import { cn } from '@/lib/utils';

const checkboxClass =
  'accent-btn-blue border-strong h-4 w-4 cursor-pointer rounded-sm align-middle disabled:cursor-not-allowed';

const iconButtonClass =
  'text-walnut hover:bg-btn-gray hover:text-espresso focus-visible:ring-focus-ring inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

export interface ReviewsTableProps {
  items: readonly AdminReview[];
  selectedIds: ReadonlySet<string>;
  busyIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  /** Omit to hide the select-all box (e.g. the featured picker, which has a limit). */
  onTogglePage?: (selectAll: boolean) => void;
  /** Omit both to hide the row actions. */
  onSetStatus?: (review: AdminReview, status: 'approved' | 'rejected') => void;
  onDelete?: (review: AdminReview) => void;
}

function Stars({ rating }: { rating: number }): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="inline-flex" role="img" aria-label={`${rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={cn(
              'h-3.5 w-3.5',
              n <= rating ? 'fill-btn-yellow text-btn-yellow' : 'text-ledger',
            )}
            aria-hidden="true"
          />
        ))}
      </span>
      <span className="text-espresso text-xs font-medium tabular-nums">{rating.toFixed(1)}</span>
    </span>
  );
}

function Chips({ review }: { review: AdminReview }): React.JSX.Element {
  return (
    <span className="flex flex-wrap gap-1.5">
      {review.verifiedPurchase ? (
        <Badge variant="confirmed">
          <BadgeCheck className="h-3 w-3" aria-hidden="true" />
          Verified
        </Badge>
      ) : null}
      <Badge variant={review.source === 'admin' ? 'shipped' : 'neutral'}>
        {reviewSourceLabel(review)}
      </Badge>
    </span>
  );
}

function RowActions({
  review,
  busy,
  onSetStatus,
  onDelete,
}: {
  review: AdminReview;
  busy: boolean;
  onSetStatus: NonNullable<ReviewsTableProps['onSetStatus']>;
  onDelete: NonNullable<ReviewsTableProps['onDelete']>;
}): React.JSX.Element {
  const who = review.customerName;
  return (
    <span className="inline-flex items-center gap-1">
      {review.status !== 'approved' ? (
        <button
          type="button"
          className={cn(iconButtonClass, 'hover:text-status-success-ink')}
          disabled={busy}
          onClick={() => onSetStatus(review, 'approved')}
          aria-label={`Approve review by ${who}`}
          title="Approve"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
      {review.status !== 'rejected' ? (
        <button
          type="button"
          className={iconButtonClass}
          disabled={busy}
          onClick={() => onSetStatus(review, 'rejected')}
          aria-label={`Reject review by ${who}`}
          title="Reject"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
      <button
        type="button"
        className={cn(iconButtonClass, 'hover:text-status-danger-ink')}
        disabled={busy}
        onClick={() => onDelete(review)}
        aria-label={`Delete review by ${who}`}
        title="Delete"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </span>
  );
}

/** Product reviews: table from `md`, cards below. */
export function ReviewsTable({
  items,
  selectedIds,
  busyIds,
  onToggle,
  onTogglePage,
  onSetStatus,
  onDelete,
}: ReviewsTableProps): React.JSX.Element {
  const allSelected = items.length > 0 && items.every((r) => selectedIds.has(r.id));
  const actions = (r: AdminReview) =>
    onSetStatus && onDelete ? (
      <RowActions
        review={r}
        busy={busyIds.has(r.id)}
        onSetStatus={onSetStatus}
        onDelete={onDelete}
      />
    ) : null;
  return (
    <>
      <div className="relative hidden overflow-x-auto md:block">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-ledger text-espresso border-b text-sm font-semibold">
              <th scope="col" className="w-10 py-3.5 pr-2 pl-4">
                {onTogglePage ? (
                  <input
                    type="checkbox"
                    className={checkboxClass}
                    checked={allSelected}
                    onChange={() => onTogglePage(!allSelected)}
                    aria-label={
                      allSelected ? 'Deselect all on this page' : 'Select all on this page'
                    }
                  />
                ) : (
                  <span className="sr-only">Select</span>
                )}
              </th>
              <th scope="col" className="px-3 py-3.5">
                Product
              </th>
              <th scope="col" className="px-3 py-3.5">
                Rating
              </th>
              <th scope="col" className="px-3 py-3.5">
                Review
              </th>
              <th scope="col" className="px-3 py-3.5">
                Customer
              </th>
              <th scope="col" className="px-3 py-3.5">
                Source
              </th>
              <th scope="col" className="px-3 py-3.5">
                Date
              </th>
              <th scope="col" className="py-3.5 pr-4 pl-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-ledger divide-y">
            {items.map((r) => {
              const isSelected = selectedIds.has(r.id);
              return (
                <tr
                  key={r.id}
                  aria-selected={isSelected}
                  className={cn(
                    'transition-colors duration-150',
                    isSelected ? 'bg-linen' : 'hover:bg-linen/60',
                  )}
                >
                  <td className="py-3 pr-2 pl-4">
                    <input
                      type="checkbox"
                      className={checkboxClass}
                      checked={isSelected}
                      onChange={() => onToggle(r.id)}
                      aria-label={`Select review by ${r.customerName}`}
                    />
                  </td>
                  <td className="text-espresso max-w-48 px-3 py-3 font-medium">{r.productName}</td>
                  <td className="px-3 py-3">
                    <Stars rating={r.rating} />
                  </td>
                  <td className="text-espresso max-w-sm px-3 py-3" title={r.comment ?? undefined}>
                    {reviewExcerpt(r.comment)}
                  </td>
                  <td className="px-3 py-3">
                    <span className="text-espresso block font-medium">{r.customerName}</span>
                    {r.city ? <span className="text-walnut block text-xs">{r.city}</span> : null}
                  </td>
                  <td className="px-3 py-3">
                    <Chips review={r} />
                  </td>
                  <td className="text-walnut px-3 py-3 whitespace-nowrap tabular-nums">
                    {formatListDate(r.createdAt)}
                  </td>
                  <td className="py-3 pr-4 pl-3 text-right">{actions(r)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-ledger divide-y md:hidden">
        {items.map((r) => (
          <li key={r.id} className={cn('space-y-2 p-4', selectedIds.has(r.id) && 'bg-linen')}>
            <div className="flex items-start justify-between gap-3">
              <label className="flex min-w-0 items-start gap-3">
                <input
                  type="checkbox"
                  className={cn(checkboxClass, 'mt-0.5')}
                  checked={selectedIds.has(r.id)}
                  onChange={() => onToggle(r.id)}
                  aria-label={`Select review by ${r.customerName}`}
                />
                <span className="min-w-0">
                  <span className="text-espresso block font-medium">{r.productName}</span>
                  <span className="text-walnut block text-xs">
                    {r.customerName}
                    {r.city ? ` · ${r.city}` : ''} · {formatListDate(r.createdAt)}
                  </span>
                </span>
              </label>
              {actions(r)}
            </div>
            <Stars rating={r.rating} />
            <p className="text-espresso text-sm">{reviewExcerpt(r.comment, 160)}</p>
            <Chips review={r} />
          </li>
        ))}
      </ul>
    </>
  );
}
