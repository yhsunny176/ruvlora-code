'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2, MessageSquareText, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { ReviewsTable } from '@/components/reviews/reviews-table';
import { Button } from '@/components/ui/button';
import {
  MAX_FEATURED_REVIEWS,
  adminReviewKeys,
  featuredReviewsKey,
  fetchFeaturedReviewIds,
  listAdminReviews,
  pickerRows,
  saveFeaturedReviewIds,
  togglePick,
} from '@/lib/admin-reviews-client';

// shortcut: only the newest 100 approved reviews are pickable; page the list if that gets tight.
const APPROVED_PARAMS = { status: 'approved' as const, limit: 100 };
const NO_IDS: ReadonlySet<string> = new Set();

export default function FeaturedReviewsPage(): React.JSX.Element {
  const queryClient = useQueryClient();
  const approvedQuery = useQuery({
    queryKey: adminReviewKeys.list(APPROVED_PARAMS),
    queryFn: () => listAdminReviews(APPROVED_PARAMS),
  });
  const savedQuery = useQuery({ queryKey: featuredReviewsKey, queryFn: fetchFeaturedReviewIds });
  const [picks, setPicks] = React.useState<string[] | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Edits start from the saved picks; rejected/deleted ones drop out here and on the next save.
  const { rows, livePicks } = pickerRows(
    approvedQuery.data?.items ?? [],
    picks ?? savedQuery.data ?? [],
  );
  const pickedSet = new Set(livePicks);
  const dirty = picks !== null;

  const toggle = (id: string) => {
    const next = togglePick(livePicks, id);
    if (next) setPicks(next);
    else toast.error(`Feature up to ${MAX_FEATURED_REVIEWS} reviews. Untick one first.`);
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveFeaturedReviewIds(livePicks);
      queryClient.setQueryData(featuredReviewsKey, livePicks);
      setPicks(null);
      toast.success('Featured reviews saved.');
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : 'Couldn’t save.');
    } finally {
      setSaving(false);
    }
  };

  const loading = approvedQuery.isPending || savedQuery.isPending;
  const failed = approvedQuery.isError || savedQuery.isError;

  return (
    <div className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 space-y-5 px-4 py-6 pb-28 sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-espresso text-2xl font-bold tracking-tight">Reviews</h1>
          <p className="text-walnut mt-1 text-sm">
            Tick up to {MAX_FEATURED_REVIEWS} approved reviews for the homepage. Its position is set
            in Homepage.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-walnut text-sm tabular-nums" aria-live="polite">
            {livePicks.length} of {MAX_FEATURED_REVIEWS} featured
          </span>
          <Button
            variant="save"
            size="lg"
            className="h-11"
            disabled={!dirty || saving || loading || failed}
            onClick={() => void save()}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Save
          </Button>
        </div>
      </div>

      <div className="border-strong bg-paper overflow-hidden rounded-lg border">
        {loading ? (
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
        ) : failed ? (
          <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <AlertCircle className="text-status-danger-ink h-8 w-8" aria-hidden="true" />
            <p className="text-espresso text-sm font-semibold">Couldn’t load reviews</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void approvedQuery.refetch();
                void savedQuery.refetch();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <MessageSquareText className="text-muted h-10 w-10" aria-hidden="true" />
            <h2 className="text-espresso text-base font-semibold">No approved reviews yet</h2>
            <p className="text-walnut text-sm">Approve reviews in Product Reviews first.</p>
          </div>
        ) : (
          <ReviewsTable items={rows} selectedIds={pickedSet} busyIds={NO_IDS} onToggle={toggle} />
        )}
      </div>
    </div>
  );
}
