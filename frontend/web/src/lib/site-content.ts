import {
  DEFAULT_HERO_BADGES_SETTINGS,
  DEFAULT_MENU_SETTINGS,
  DEFAULT_VARIANT_TYPE_COPY,
  type HeroBadgesSettings,
  PUBLIC_SITE_CONTENT_KEYS,
  PublicReviewSchema,
  type PublicReview,
  SITE_CONTENT_SCHEMAS,
  type MenuSettings,
  type PublicSiteContent,
  type VariantTypesSettings,
} from '@ruvlora/shared';
import { cache } from 'react';
import { internalApiHeaders, resolveServerApiBaseUrl } from '@/lib/catalog-api';

/**
 * Admin-edited site content (footer, menu, popups, ...) from `GET /settings/public`, once per
 * request. `null` means the API could not be reached; a key that fails to parse is left
 * `undefined`. Either way components fall back to their built-in constants.
 */
export const fetchSiteContent = cache(async (): Promise<PublicSiteContent | null> => {
  const apiUrl = resolveServerApiBaseUrl();
  if (!apiUrl) return null;

  try {
    const response = await fetch(`${apiUrl}/settings/public`, {
      next: { revalidate: 300, tags: ['site-settings'] },
      headers: internalApiHeaders(),
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return null;

    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

    const content: Record<string, unknown> = {};
    for (const key of PUBLIC_SITE_CONTENT_KEYS) {
      const parsed = SITE_CONTENT_SCHEMAS[key].safeParse((body as Record<string, unknown>)[key]);
      if (parsed.success) content[key] = parsed.data;
    }
    return content as PublicSiteContent;
  } catch {
    return null;
  }
});

/** Visible top-nav items: the saved menu wins whole; none saved or API down -> built-in menu. */
export async function fetchMenuNavItems(): Promise<MenuSettings['items']> {
  const menu = (await fetchSiteContent())?.menu ?? DEFAULT_MENU_SETTINGS;
  return menu.items.filter((item) => item.visible);
}

/** Our Services badges: the saved list wins whole; none saved or API down -> built-in four. */
export async function fetchHeroBadges(): Promise<HeroBadgesSettings['items']> {
  return ((await fetchSiteContent())?.hero_badges ?? DEFAULT_HERO_BADGES_SETTINGS).items;
}

/** PDP "What you get" texts per type: saved copy wins whole; none saved or API down -> defaults. */
export async function fetchVariantTypeCopy(): Promise<VariantTypesSettings> {
  return (await fetchSiteContent())?.variant_types ?? DEFAULT_VARIANT_TYPE_COPY;
}

/** Homepage testimonials: approved picks in the admin's order. API down or bad data -> none. */
export async function fetchFeaturedReviews(): Promise<PublicReview[]> {
  const apiUrl = resolveServerApiBaseUrl();
  if (!apiUrl) return [];
  try {
    const response = await fetch(`${apiUrl}/reviews/featured`, {
      // Picks change via site-settings; approve/reject/delete revalidate `reviews`.
      next: { revalidate: 300, tags: ['reviews', 'site-settings'] },
      headers: internalApiHeaders(),
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return [];
    const parsed = PublicReviewSchema.array().safeParse(await response.json());
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
