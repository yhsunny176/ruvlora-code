import {
  PublicBrandSchema,
  PublicProductDetailSchema,
  PublicProductListResponseSchema,
  PublicReviewsResponseSchema,
  type PublicBrand,
  type PublicProductListQuery,
  type PublicReviewsResponse,
} from '@ruvlora/shared';
import {
  resolveMediaUrl,
  toCatalogListItem,
  toCatalogProductDetail,
  type CatalogListItem,
  type CatalogProductDetail,
} from '@/lib/catalog-mappers';

/**
 * Server-side catalog fetchers. The single owner of storefront catalog data: on failure
 * callers get a typed error and must render an error state, never fallback dummy products.
 */

export const CATALOG_REVALIDATE_SECONDS = 60;
const CATALOG_TIMEOUT_MS = 5000;

export type CatalogError = 'not_configured' | 'unavailable' | 'invalid_response' | 'not_found';
export type CatalogResult<T> = { ok: true; data: T } | { ok: false; error: CatalogError };

export type CatalogListQuery = Partial<PublicProductListQuery>;

export interface CatalogPage {
  readonly items: readonly CatalogListItem[];
  readonly page: number;
  readonly totalPages: number;
  readonly total: number;
}

export interface CatalogFetchOptions {
  /** Defaults to `API_PROXY_TARGET` / `NEXT_PUBLIC_API_URL`; `null` means not configured. */
  readonly apiBaseUrl?: string | null;
  /** Defaults to `NEXT_PUBLIC_MEDIA_URL`. */
  readonly mediaBaseUrl?: string;
  readonly fetchImpl?: typeof fetch;
  /** Cancels the request early (the 5 s timeout still applies). */
  readonly signal?: AbortSignal;
}

/** Server-side fetches send the internal key so the API's per-IP limit does not count them. */
export function internalApiHeaders(): Record<string, string> {
  const key = process.env.INTERNAL_API_KEY;
  return key ? { 'x-internal-key': key } : {};
}

export function resolveServerApiBaseUrl(): string | null {
  const raw = (process.env.API_PROXY_TARGET || process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!/^https?:\/\//i.test(raw)) return null;
  return raw.replace(/\/+$/, '');
}

/** Price brackets travel as `min-max`; everything else as its string form. */
function serialiseListEntry(entry: unknown): string {
  if (entry && typeof entry === 'object' && 'min' in entry && 'max' in entry) {
    return `${String(entry.min)}-${String(entry.max)}`;
  }
  return String(entry);
}

export function buildCatalogQueryString(query: CatalogListQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length > 0) params.set(key, value.map(serialiseListEntry).join(','));
      continue;
    }
    params.set(key, String(value));
  }
  return params.toString();
}

/** Structural view of a Zod schema, so the web app needs no direct `zod` dependency. */
export interface ResponseParser<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false };
}

export async function getJson<T>(
  path: string,
  schema: ResponseParser<T>,
  tags: string[],
  options: CatalogFetchOptions,
): Promise<CatalogResult<T>> {
  const apiBaseUrl =
    options.apiBaseUrl === undefined ? resolveServerApiBaseUrl() : options.apiBaseUrl;
  if (!apiBaseUrl) return { ok: false, error: 'not_configured' };

  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {
      next: { revalidate: CATALOG_REVALIDATE_SECONDS, tags },
      headers: internalApiHeaders(),
      signal: options.signal
        ? AbortSignal.any([AbortSignal.timeout(CATALOG_TIMEOUT_MS), options.signal])
        : AbortSignal.timeout(CATALOG_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, error: 'unavailable' };
  }

  if (response.status === 404) return { ok: false, error: 'not_found' };
  if (!response.ok) return { ok: false, error: 'unavailable' };

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: 'invalid_response' };
  }

  const parsed = schema.safeParse(body);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, error: 'invalid_response' };
}

const mediaBase = (options: CatalogFetchOptions) =>
  options.mediaBaseUrl ?? process.env.NEXT_PUBLIC_MEDIA_URL;

export async function fetchCatalogProducts(
  query: CatalogListQuery = {},
  options: CatalogFetchOptions = {},
): Promise<CatalogResult<CatalogPage>> {
  const qs = buildCatalogQueryString(query);
  const result = await getJson(
    `/catalog/products${qs ? `?${qs}` : ''}`,
    PublicProductListResponseSchema,
    ['products'],
    options,
  );
  if (!result.ok) return result;

  const media = mediaBase(options);
  return {
    ok: true,
    data: {
      items: result.data.data.map((item) => toCatalogListItem(item, media)),
      page: result.data.meta.page,
      totalPages: result.data.meta.totalPages,
      total: result.data.meta.total,
    },
  };
}

export async function fetchCatalogProduct(
  slug: string,
  options: CatalogFetchOptions = {},
): Promise<CatalogResult<CatalogProductDetail>> {
  const result = await getJson(
    `/catalog/products/${encodeURIComponent(slug)}`,
    PublicProductDetailSchema,
    ['products', `product:${slug}`],
    options,
  );
  if (!result.ok) return result;
  return { ok: true, data: toCatalogProductDetail(result.data, mediaBase(options)) };
}

/** Approved reviews and their average. shortcut: first 20 only, add paging if a product passes that. */
export function fetchProductReviews(
  slug: string,
  options: CatalogFetchOptions = {},
): Promise<CatalogResult<PublicReviewsResponse>> {
  return getJson(
    `/catalog/products/${encodeURIComponent(slug)}/reviews?limit=20`,
    PublicReviewsResponseSchema,
    ['reviews', `reviews:${slug}`],
    options,
  );
}

export async function fetchPublishedBrands(
  options: CatalogFetchOptions = {},
): Promise<CatalogResult<PublicBrand[]>> {
  const result = await getJson(
    '/catalog/brands/published',
    PublicBrandSchema.array(),
    ['brands', 'products'],
    options,
  );
  if (!result.ok) return result;

  const media = mediaBase(options);
  return {
    ok: true,
    data: result.data.map((brand) => ({
      ...brand,
      logoUrl: resolveMediaUrl(brand.logoUrl, media),
    })),
  };
}
