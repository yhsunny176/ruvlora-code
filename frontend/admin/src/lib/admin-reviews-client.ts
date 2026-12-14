import {
  AdminReviewCreateSchema,
  AdminReviewsResponseSchema,
  FeaturedReviewsSettingsSchema,
  type AdminReview,
  type AdminReviewCreate,
  type AdminReviewsResponse,
  type ReviewStatus,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export interface ReviewListParams {
  status: ReviewStatus;
  page?: number | undefined;
  limit?: number | undefined;
}

export const REVIEW_TABS: ReadonlyArray<{ id: ReviewStatus; label: string }> = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

export function reviewApiSearch(params: ReviewListParams): string {
  const qs = new URLSearchParams({ status: params.status });
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  return `?${qs.toString()}`;
}

export const reviewSourceLabel = (r: AdminReview): string =>
  r.source === 'admin' ? `Added by ${r.createdByName ?? 'an admin'}` : 'Website';

/** First `max` characters, cut at a word, with an ellipsis. */
export function reviewExcerpt(comment: string | null, max = 90): string {
  const s = (comment ?? '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : s.slice(0, max)).trimEnd()}…`;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminReviewKeys = {
  all: ['admin-reviews'] as const,
  list: (params: ReviewListParams) => ['admin-reviews', 'list', params] as const,
  count: (status: ReviewStatus) => ['admin-reviews', 'count', status] as const,
};

export async function listAdminReviews(params: ReviewListParams): Promise<AdminReviewsResponse> {
  const data = await adminApiFetch<unknown>(`/admin/reviews${reviewApiSearch(params)}`);
  const parsed = AdminReviewsResponseSchema.safeParse(data);
  if (!parsed.success) throw new Error('The server sent the reviews in an unexpected format.');
  return parsed.data;
}

/** Reviews in one tab (a 1-row page; only `total` is used). */
export async function countAdminReviews(status: ReviewStatus): Promise<number> {
  return (await listAdminReviews({ status, limit: 1 })).total;
}

export async function setAdminReviewStatus(
  id: string,
  status: 'approved' | 'rejected',
): Promise<void> {
  await adminApiFetch<unknown>(`/admin/reviews/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteAdminReview(id: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function createAdminReview(input: AdminReviewCreate): Promise<void> {
  await adminApiFetch<unknown>('/admin/reviews', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// ---------------------------------------------------------------------------
// Add form
// ---------------------------------------------------------------------------

export interface ReviewFormValues {
  productId: string;
  customerId: string;
  city: string;
  rating: number;
  comment: string;
}

export type ReviewFormField = keyof ReviewFormValues;

export type ReviewFormResult =
  | { ok: true; input: AdminReviewCreate }
  | { ok: false; errors: Partial<Record<ReviewFormField, string>> };

export function reviewFormToInput(values: ReviewFormValues): ReviewFormResult {
  const parsed = AdminReviewCreateSchema.safeParse(values);
  if (parsed.success) return { ok: true, input: parsed.data };
  const errors: Partial<Record<ReviewFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as ReviewFormField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { ok: false, errors };
}

// ---------------------------------------------------------------------------
// Featured reviews (homepage testimonials)
// ---------------------------------------------------------------------------

export const MAX_FEATURED_REVIEWS = 6;
export const featuredReviewsKey = ['admin', 'settings', 'featured_reviews'] as const;

/** Saved picks, in display order; none saved yet -> []. */
export async function fetchFeaturedReviewIds(): Promise<string[]> {
  const data = await adminApiFetch<{ featured_reviews?: unknown } | null>('/settings/public');
  const parsed = FeaturedReviewsSettingsSchema.safeParse(data?.featured_reviews);
  return parsed.success ? parsed.data.reviewIds : [];
}

export async function saveFeaturedReviewIds(reviewIds: string[]): Promise<void> {
  await adminApiFetch<unknown>('/settings/admin/featured_reviews', {
    method: 'PUT',
    body: JSON.stringify({ value: { reviewIds } }),
  });
}

/** Adds or removes a pick; returns null when adding would go past the limit. */
export function togglePick(picks: readonly string[], id: string): string[] | null {
  if (picks.includes(id)) return picks.filter((p) => p !== id);
  return picks.length >= MAX_FEATURED_REVIEWS ? null : [...picks, id];
}

/** Picks first in their order, then the rest; picks no longer approved are dropped. */
export function pickerRows(
  approved: readonly AdminReview[],
  picks: readonly string[],
): { rows: AdminReview[]; livePicks: string[] } {
  const byId = new Map(approved.map((r) => [r.id, r]));
  const livePicks = picks.filter((id) => byId.has(id));
  const picked = livePicks.map((id) => byId.get(id) as AdminReview);
  return { rows: [...picked, ...approved.filter((r) => !livePicks.includes(r.id))], livePicks };
}
