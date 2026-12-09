'use client';

import * as React from 'react';
import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MessageSquareText,
  Plus,
  RefreshCw,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AdminReview, ReviewStatus } from '@ruvlora/shared';
import { AddReviewDialog } from '@/components/reviews/add-review-dialog';
import { ReviewsTable } from '@/components/reviews/reviews-table';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  REVIEW_TABS,
  adminReviewKeys,
  countAdminReviews,
  deleteAdminReview,
  listAdminReviews,
  setAdminReviewStatus,
} from '@/lib/admin-reviews-client';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const barButton =
  'inline-flex h-9 items-center gap-2 rounded-md bg-sidebar-surface px-3 text-sm font-medium text-sidebar-ink transition-colors duration-150 hover:bg-sidebar-border focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 cursor-pointer';

const CARDS: Record<ReviewStatus, { icon: LucideIcon; tone: string }> = {
  pending: { icon: Clock, tone: 'text-status-warning-ink' },
  approved: { icon: CheckCircle2, tone: 'text-status-success-ink' },
  rejected: { icon: XCircle, tone: 'text-status-danger-ink' },
};

export default function ProductReviewsPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState<ReviewStatus>('pending');
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [busyIds, setBusyIds] = React.useState<Set<string>>(new Set());
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<AdminReview | null>(null);

  const counts = useQueries({
    queries: REVIEW_TABS.map((t) => ({
      queryKey: adminReviewKeys.count(t.id),
      queryFn: () => countAdminReviews(t.id),
    })),
  });

  const listParams = { status, page, limit: PAGE_SIZE };
  const listQuery = useQuery({
    queryKey: adminReviewKeys.list(listParams),
    queryFn: () => listAdminReviews(listParams),
    placeholderData: keepPreviousData,
  });
  const data = listQuery.data;
  const items = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const switchTab = (next: ReviewStatus) => {
    setStatus(next);
    setPage(1);
    setSelected(new Set());
  };

  /** Runs one action per review; keeps failed ones selected and reports them. */
  const runEach = async (
    ids: string[],
    action: (id: string) => Promise<void>,
    done: (n: number) => string,
  ): Promise<void> => {
    setBusyIds((prev) => new Set([...prev, ...ids]));
    const results = await Promise.allSettled(ids.map(action));
    const failed = ids.filter((_, i) => results[i]?.status === 'rejected');
    const ok = ids.length - failed.length;
    if (ok > 0) toast.success(done(ok));
    const firstError = results.find((r) => r.status === 'rejected');
    if (firstError?.status === 'rejected') {
      toast.error(errorMessage(firstError.reason, `${failed.length} couldn’t be updated.`));
    }
    setBusyIds((prev) => new Set([...prev].filter((id) => !ids.includes(id))));
    setSelected(new Set(failed));
    await queryClient.invalidateQueries({ queryKey: adminReviewKeys.all });
  };

  const setStatusFor = (ids: string[], next: 'approved' | 'rejected') =>
    runEach(
      ids,
      (id) => setAdminReviewStatus(id, next),
      (n) => `${n} review${n === 1 ? '' : 's'} ${next}.`,
    );

  const confirmDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    await runEach([target.id], deleteAdminReview, () => 'Review deleted.');
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Product Reviews</h1>
          <p className="text-walnut mt-1 text-sm">
            Approved reviews show on the product page. Customer reviews wait here first.
          </p>
        </div>
        <Button variant="save" size="lg" className="h-11" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add review
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {REVIEW_TABS.map((t, i) => {
          const { icon: Icon, tone } = CARDS[t.id];
          const count = counts[i];
          return (
            <div key={t.id} className="bg-paper border-strong rounded-lg border p-1.5">
              <span
                className={cn('flex items-center gap-2 px-1.5 pt-1 pb-2 text-sm font-medium', tone)}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t.label}
              </span>
              <span className="bg-linen flex min-h-16 items-end rounded-md px-3 pt-5 pb-2.5">
                {count?.data !== undefined ? (
                  <span className="text-espresso text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                    {count.data}
                  </span>
                ) : count?.isError ? (
                  <span className="text-muted text-sm">—</span>
                ) : (
                  <span className="bg-ledger block h-7 w-12 animate-pulse rounded-sm" />
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div
        role="tablist"
        aria-label="Review status"
        className="bg-linen inline-flex max-w-full overflow-x-auto rounded-md p-1"
      >
        {REVIEW_TABS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={status === t.id}
            onClick={() => switchTab(t.id)}
            className={cn(
              'focus-visible:ring-focus-ring h-8 shrink-0 cursor-pointer rounded-sm px-4 text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none',
              status === t.id
                ? 'bg-paper text-espresso font-medium shadow-sm'
                : 'text-walnut hover:text-espresso',
            )}
          >
            {t.label}
            {counts[i]?.data !== undefined ? (
              <span className="ml-1.5 tabular-nums">({counts[i]?.data})</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {listQuery.isLoading ? (
          <div
            className="space-y-3 p-6"
            role="status"
            aria-busy="true"
            aria-label="Loading reviews"
          >
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-linen h-12 animate-pulse rounded-md" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-espresso text-sm font-semibold">Couldn’t load reviews</p>
              <p className="text-walnut text-xs">
                {errorMessage(listQuery.error, 'Check the API connection and retry.')}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <MessageSquareText className="text-muted h-10 w-10" aria-hidden="true" />
            <h2 className="text-espresso text-base font-semibold">No {status} reviews</h2>
            <p className="text-walnut text-sm">
              {status === 'pending'
                ? 'New reviews from the product pages will appear here.'
                : 'Nothing here yet.'}
            </p>
          </div>
        ) : (
          <>
            <ReviewsTable
              items={items}
              selectedIds={selected}
              busyIds={busyIds}
              onToggle={(id) =>
                setSelected((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(id)) next.add(id);
                  return next;
                })
              }
              onTogglePage={(all) => setSelected(all ? new Set(items.map((r) => r.id)) : new Set())}
              onSetStatus={(r, next) => void setStatusFor([r.id], next)}
              onDelete={setDeleting}
            />
            {data && totalPages > 1 ? (
              <div className="border-ledger flex items-center justify-between gap-3 border-t px-4 py-3 text-sm">
                <span className="text-walnut tabular-nums">
                  {(data.page - 1) * data.limit + 1}–{Math.min(data.page * data.limit, data.total)}{' '}
                  of {data.total}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page <= 1 || listQuery.isFetching}
                    onClick={() => setPage(data.page - 1)}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <span className="text-walnut tabular-nums">
                    Page {data.page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page >= totalPages || listQuery.isFetching}
                    onClick={() => setPage(data.page + 1)}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {selected.size > 0 ? (
        <div
          role="toolbar"
          aria-label="Bulk actions for selected reviews"
          className="bg-sidebar fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-2 rounded-lg p-2.5 shadow-lg sm:bottom-6 lg:left-[calc(50%+7.5rem)]"
        >
          <span
            className="text-sidebar-ink px-2 text-sm font-semibold tabular-nums"
            aria-live="polite"
          >
            {selected.size} selected
          </span>
          {status !== 'approved' ? (
            <button
              type="button"
              className={barButton}
              disabled={busyIds.size > 0}
              onClick={() => void setStatusFor([...selected], 'approved')}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              Approve
            </button>
          ) : null}
          {status !== 'rejected' ? (
            <button
              type="button"
              className={barButton}
              disabled={busyIds.size > 0}
              onClick={() => void setStatusFor([...selected], 'rejected')}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Reject
            </button>
          ) : null}
          {busyIds.size > 0 ? (
            <Loader2 className="text-sidebar-muted h-4 w-4 animate-spin" aria-label="Working" />
          ) : null}
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            aria-label="Clear selection"
            className="text-sidebar-muted hover:text-sidebar-ink focus-visible:ring-focus-ring ml-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {adding ? <AddReviewDialog onClose={() => setAdding(false)} /> : null}
      {deleting ? (
        <Modal
          title="Delete this review?"
          onClose={() => setDeleting(null)}
          className="sm:max-w-md"
          footer={
            <>
              <Button variant="outline" onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => void confirmDelete()}>
                Delete
              </Button>
            </>
          }
        >
          <p className="text-walnut text-sm">
            {deleting.customerName} on {deleting.productName}. This can’t be undone.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
