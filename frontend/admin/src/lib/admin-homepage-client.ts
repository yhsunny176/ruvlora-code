import {
  DEFAULT_HOMEPAGE_SETTINGS,
  HomepageSettingsSchema,
  type HomepageSettings,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const adminHomepageKeys = { homepage: ['admin', 'settings', 'homepage'] as const };

export type HomepageSectionId = HomepageSettings['sections'][number]['id'];

/** Admin names for each home section; `defaultTitle` marks the ones whose heading can be renamed. */
export const HOMEPAGE_SECTIONS: Record<
  HomepageSectionId,
  { label: string; defaultTitle?: string; hint?: string }
> = {
  brand_marquee: { label: 'Brand logos strip' },
  best_selling: { label: 'Best sellers', defaultTitle: 'Best Selling Fragrances' },
  seasonal: { label: 'Seasonal picks', defaultTitle: 'Winter’s Most Wanted Scents' },
  text: { label: 'Brand statement' },
  services: { label: 'Our Services badges', hint: 'Edit the badges under Hero Badges' },
  men: { label: 'Men’s collection', defaultTitle: "The Gentleman's Collection" },
  promotion: { label: 'Promotion banner', hint: 'Edit the banner under Banners' },
  women: { label: 'Women’s collection', defaultTitle: 'Her Signature Scent' },
  reviews: { label: 'Customer reviews', hint: 'Shows once reviews are featured' },
};

/** The saved layout, or null when none is saved yet (the storefront then uses the built-in order). */
export async function fetchHomepageSettings(): Promise<HomepageSettings | null> {
  const data = await adminApiFetch<{ homepage?: unknown } | null>('/settings/public');
  const parsed = HomepageSettingsSchema.safeParse(data?.homepage);
  return parsed.success ? parsed.data : null;
}

export async function saveHomepageSettings(input: HomepageSettings): Promise<HomepageSettings> {
  await adminApiFetch<unknown>('/settings/admin/homepage', {
    method: 'PUT',
    body: JSON.stringify({ value: input }),
  });
  return input;
}

/** A section row; `title` is '' when the built-in heading is kept. */
export type HomepageRow = { id: HomepageSectionId; title: string; visible: boolean };

/** Errors keyed `sections.<row>.title`, or `sections` for the whole list. */
export type HomepageFormErrors = Partial<Record<string, string>>;

/** Saved order first; sections the saved list lacks (added in a later release) follow, visible. */
export function homepageToRows(saved: HomepageSettings | null): HomepageRow[] {
  const sections = saved?.sections ?? [];
  const missing = DEFAULT_HOMEPAGE_SETTINGS.sections.filter(
    (d) => !sections.some((s) => s.id === d.id),
  );
  return [...sections, ...missing].map(({ id, title, visible }) => ({
    id,
    title: title ?? '',
    visible,
  }));
}

export type HomepageFormResult =
  { ok: true; input: HomepageSettings } | { ok: false; errors: HomepageFormErrors };

/** Parses the rows with the shared schema the API applies (title <= 60, blank -> built-in). */
export function homepageRowsToInput(rows: HomepageRow[]): HomepageFormResult {
  const parsed = HomepageSettingsSchema.safeParse({ sections: rows });
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: HomepageFormErrors = {};
  for (const issue of parsed.error.issues) {
    const [, index, field] = issue.path;
    const key =
      typeof index === 'number' && field ? `sections.${index}.${String(field)}` : 'sections';
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
