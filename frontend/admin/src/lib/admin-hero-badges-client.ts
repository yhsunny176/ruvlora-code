import {
  DEFAULT_HERO_BADGES_SETTINGS,
  HeroBadgesSettingsSchema,
  type HeroBadgesSettings,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const adminHeroBadgesKeys = { badges: ['admin', 'settings', 'hero_badges'] as const };
export const MAX_HERO_BADGES = 4;

export type HeroBadge = HeroBadgesSettings['items'][number];
export type HeroBadgeIcon = HeroBadge['icon'];

export const HERO_BADGE_ICONS: { id: HeroBadgeIcon; label: string }[] = [
  { id: 'source', label: 'Airplane (sourcing)' },
  { id: 'delivery', label: 'Truck (delivery)' },
  { id: 'brands', label: 'Bag (brands)' },
  { id: 'cod', label: 'Cash (payment)' },
];

/** The saved badges, or null when none are saved yet (the storefront then shows its built-in four). */
export async function fetchHeroBadgesSettings(): Promise<HeroBadgesSettings | null> {
  const data = await adminApiFetch<{ hero_badges?: unknown } | null>('/settings/public');
  const parsed = HeroBadgesSettingsSchema.safeParse(data?.hero_badges);
  return parsed.success ? parsed.data : null;
}

export async function saveHeroBadgesSettings(
  input: HeroBadgesSettings,
): Promise<HeroBadgesSettings> {
  await adminApiFetch<unknown>('/settings/admin/hero_badges', {
    method: 'PUT',
    body: JSON.stringify({ value: input }),
  });
  return input;
}

/** A badge plus a stable key for drag and drop. */
export type HeroBadgeRow = HeroBadge & { key: string };

/** Errors keyed `items.<row>.title` / `items.<row>.text`, or `items` for the whole list. */
export type HeroBadgeFormErrors = Partial<Record<string, string>>;

export function heroBadgesToRows(saved: HeroBadgesSettings | null): HeroBadgeRow[] {
  return (saved ?? DEFAULT_HERO_BADGES_SETTINGS).items.map((item, i) => ({
    ...item,
    key: `b${i}`,
  }));
}

export type HeroBadgeFormResult =
  { ok: true; input: HeroBadgesSettings } | { ok: false; errors: HeroBadgeFormErrors };

/** Parses the rows with the shared schema the API applies (1-4 badges, title <= 40, text <= 120). */
export function heroBadgeRowsToInput(rows: HeroBadgeRow[]): HeroBadgeFormResult {
  const items = rows.map(({ icon, title, text }) => ({ icon, title, text }));
  const parsed = HeroBadgesSettingsSchema.safeParse({ items });
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: HeroBadgeFormErrors = {};
  for (const issue of parsed.error.issues) {
    const [, index, field] = issue.path;
    const key = typeof index === 'number' && field ? `items.${index}.${String(field)}` : 'items';
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
