import {
  fetchCatalogProducts,
  type CatalogFetchOptions,
  type CatalogResult,
} from '@/lib/catalog-api';
import type { CatalogListItem } from '@/lib/catalog-mappers';

/** Header search dropdown: products shown while typing (see tasks/plan-search.md). */
export const SUGGESTION_MIN_CHARS = 2;
export const SUGGESTION_LIMIT = 6;
export const SUGGESTION_DEBOUNCE_MS = 250;
const SUGGESTION_MAX_CHARS = 120;
const SUGGESTION_CACHE_SIZE = 30;

export interface SuggestionPage {
  readonly items: readonly CatalogListItem[];
  /** All matches, for the "See all N results" link. */
  readonly total: number;
}

export type SuggestionResult = CatalogResult<SuggestionPage>;

/** Lowercased, trimmed, single-spaced term the API is asked for; `null` when too short. */
export function normalizeSuggestionTerm(input: string): string | null {
  const term = input.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, SUGGESTION_MAX_CHARS);
  return term.length >= SUGGESTION_MIN_CHARS ? term : null;
}

const EMPTY: SuggestionResult = { ok: true, data: { items: [], total: 0 } };

/**
 * Browser-side suggestion lookup through the `/api/v1` proxy. Successful answers are cached
 * per term (oldest dropped first), so back-spacing to an earlier term costs no request.
 */
export function createSuggestionSearch(
  options: Pick<CatalogFetchOptions, 'fetchImpl' | 'mediaBaseUrl'> = {},
): (input: string, signal?: AbortSignal) => Promise<SuggestionResult> {
  const cache = new Map<string, SuggestionResult>();

  return async (input, signal) => {
    const term = normalizeSuggestionTerm(input);
    if (!term) return EMPTY;
    const cached = cache.get(term);
    if (cached) return cached;

    const result = await fetchCatalogProducts(
      { search: term, limit: SUGGESTION_LIMIT },
      { ...options, apiBaseUrl: '/api/v1', ...(signal ? { signal } : {}) },
    );
    if (!result.ok) return result;

    const page: SuggestionResult = {
      ok: true,
      data: { items: result.data.items, total: result.data.total },
    };
    if (cache.size >= SUGGESTION_CACHE_SIZE) cache.delete(cache.keys().next().value as string);
    cache.set(term, page);
    return page;
  };
}

export interface HighlightPart {
  readonly text: string;
  readonly match: boolean;
}

/** Splits `text` around case-insensitive matches of `term`, for `<mark>` rendering without raw HTML. */
export function splitHighlight(text: string, term: string): HighlightPart[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return [{ text, match: false }];

  const parts: HighlightPart[] = [];
  const haystack = text.toLowerCase();
  let from = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    from = at + needle.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts;
}
