import { DEFAULT_HOMEPAGE_SETTINGS, type HomepageSettings } from '@ruvlora/shared';
import { fetchSiteContent } from '@/lib/site-content';

export type HomeSectionId = HomepageSettings['sections'][number]['id'];
export interface HomeSection {
  readonly id: HomeSectionId;
  /** Admin rename; null keeps the section's built-in title. */
  readonly title: string | null;
}

/**
 * Visible home sections (after the hero) in render order. The saved order wins; a section the
 * saved list does not mention (added in a later release) shows at the end.
 */
export function resolveHomeSections(settings: HomepageSettings | undefined): HomeSection[] {
  const saved = settings?.sections ?? [];
  const missing = DEFAULT_HOMEPAGE_SETTINGS.sections.filter(
    (d) => !saved.some((s) => s.id === d.id),
  );
  return [...saved, ...missing].filter((s) => s.visible).map(({ id, title }) => ({ id, title }));
}

export async function fetchHomeSections(): Promise<HomeSection[]> {
  return resolveHomeSections((await fetchSiteContent())?.homepage);
}
