import { ReviewSubmitSchema } from '@ruvlora/shared';
import { resolveAuthApiUrl } from '@/lib/auth-client';

export type ReviewSubmitResult = { ok: true } | { ok: false; message: string };

/** Posts a storefront review. The API stores it as pending until an admin approves it. */
export async function submitProductReview(
  slug: string,
  input: unknown,
  fetchImpl: typeof fetch = fetch,
): Promise<ReviewSubmitResult> {
  const parsed = ReviewSubmitSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? 'Check your review details.' };
  }

  let response: Response;
  try {
    response = await fetchImpl(
      resolveAuthApiUrl(`/catalog/products/${encodeURIComponent(slug)}/reviews`),
      {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      },
    );
  } catch {
    return {
      ok: false,
      message: 'Could not reach Ruvlora right now. Please check your connection and try again.',
    };
  }

  if (response.ok) return { ok: true };
  if (response.status === 429) {
    return {
      ok: false,
      message: 'You have sent several reviews recently. Please try again later.',
    };
  }

  const payload = (await response.json().catch(() => ({}))) as { message?: unknown };
  return {
    ok: false,
    message:
      typeof payload.message === 'string'
        ? payload.message
        : 'Could not send your review. Please try again.',
  };
}
