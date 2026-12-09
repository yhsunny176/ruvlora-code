import { DEFAULT_MENU_SETTINGS, MenuSettingsSchema, type MenuSettings } from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const adminMenuKeys = { menu: ['admin', 'settings', 'menu'] as const };
export const MAX_MENU_ITEMS = 10;
/** This item opens the Brands mega-menu on the storefront, so it can be renamed or hidden, not removed. */
export const BRANDS_MENU_ITEM_ID = 'brands';

/** The saved menu, or null when none is saved yet (the storefront then shows its built-in one). */
export async function fetchMenuSettings(): Promise<MenuSettings | null> {
  const data = await adminApiFetch<{ menu?: unknown } | null>('/settings/public');
  const parsed = MenuSettingsSchema.safeParse(data?.menu);
  return parsed.success ? parsed.data : null;
}

export async function saveMenuSettings(input: MenuSettings): Promise<MenuSettings> {
  await adminApiFetch<unknown>('/settings/admin/menu', {
    method: 'PUT',
    body: JSON.stringify({ value: input }),
  });
  return input;
}

export interface MenuRow {
  /** Stable key for drag and drop. */
  key: string;
  /** Saved id; null for a row added in this session (one is made from the label on save). */
  id: string | null;
  label: string;
  href: string;
  visible: boolean;
}

/** Errors keyed `items.<row>.label` / `items.<row>.href`, or `items` for the whole list. */
export type MenuFormErrors = Partial<Record<string, string>>;

export function menuToRows(saved: MenuSettings | null): MenuRow[] {
  return (saved ?? DEFAULT_MENU_SETTINGS).items.map((item) => ({ ...item, key: item.id }));
}

const slugify = (label: string): string =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 34) || 'link';

export type MenuFormResult =
  { ok: true; input: MenuSettings } | { ok: false; errors: MenuFormErrors };

/** Parses the rows with the shared schema the API applies; new rows get a unique id from their label. */
export function menuRowsToInput(rows: MenuRow[]): MenuFormResult {
  const taken = new Set(rows.flatMap((r) => (r.id ? [r.id] : [])));
  const items = rows.map(({ id, label, href, visible }) => {
    if (id) return { id, label, href, visible };
    const base = slugify(label);
    let next = base;
    for (let n = 2; taken.has(next); n++) next = `${base}-${n}`;
    taken.add(next);
    return { id: next, label, href, visible };
  });

  const parsed = MenuSettingsSchema.safeParse({ items });
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: MenuFormErrors = {};
  for (const issue of parsed.error.issues) {
    const [, index, field] = issue.path;
    const key = typeof index === 'number' && field ? `items.${index}.${String(field)}` : 'items';
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
