import { PopupsSettingsSchema, type BannerStatus, type PopupsSettings } from '@ruvlora/shared';
import { ApiError, adminApiFetch } from './query-client';
import { dhakaDayEnd, dhakaDayStart, isoToDhakaDate } from './admin-coupons-client';
import { formatListDate } from './product-list-format';

export const adminPopupKeys = { all: ['admin', 'settings', 'popups'] as const };
export const MAX_POPUPS = 10;

export type Popup = PopupsSettings['items'][number];
export type PopupPage = Popup['pages'][number];
export type PopupStatus = BannerStatus;
export type PopupAspectRatio = Popup['aspectRatio'];

/** Ratio choices for the popup image, with the size to export the artwork at. */
export const POPUP_ASPECT_RATIOS: ReadonlyArray<{
  id: PopupAspectRatio;
  label: string;
  size: string;
}> = [
  { id: '1:1', label: 'Square (1:1)', size: '1080 × 1080' },
  { id: '4:5', label: 'Portrait (4:5)', size: '1080 × 1350' },
  { id: '2:3', label: 'Tall (2:3)', size: '1080 × 1620' },
  { id: '3:2', label: 'Landscape (3:2)', size: '1620 × 1080' },
  { id: '16:9', label: 'Wide (16:9)', size: '1920 × 1080' },
];

/** Saved popups in priority order; [] when none are saved. */
export async function fetchPopups(): Promise<Popup[]> {
  const data = await adminApiFetch<{ popups?: unknown } | null>('/settings/public');
  const parsed = PopupsSettingsSchema.safeParse(data?.popups);
  return parsed.success ? parsed.data.items : [];
}

/** Saves the whole list (the setting is one JSON value). */
export async function savePopups(items: Popup[]): Promise<Popup[]> {
  await adminApiFetch<unknown>('/settings/admin/popups', {
    method: 'PUT',
    body: JSON.stringify({ value: { items } }),
  });
  return items;
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export const POPUP_PAGES: ReadonlyArray<{ id: PopupPage; label: string }> = [
  { id: 'all', label: 'All pages (except cart & checkout)' },
  { id: 'home', label: 'Home' },
  { id: 'shop', label: 'Shop' },
  { id: 'product', label: 'Product pages' },
];

export function popupStatus(popup: Popup, now: Date = new Date()): PopupStatus {
  if (!popup.isActive) return 'inactive';
  if (popup.endsAt && now > new Date(popup.endsAt)) return 'expired';
  if (popup.startsAt && now < new Date(popup.startsAt)) return 'scheduled';
  return 'live';
}

export function formatPopupSchedule(popup: Popup): string {
  const from = popup.startsAt ? formatListDate(popup.startsAt) : null;
  const until = popup.endsAt ? formatListDate(popup.endsAt) : null;
  if (from && until) return `${from} – ${until}`;
  if (until) return `Until ${until}`;
  if (from) return `From ${from}`;
  return 'Always';
}

export function formatPopupRules(popup: Popup): string {
  const pages = popup.pages.includes('all')
    ? 'All pages'
    : popup.pages.map((p) => POPUP_PAGES.find((x) => x.id === p)?.label ?? p).join(', ');
  const trigger =
    popup.trigger.type === 'delay'
      ? `after ${popup.trigger.seconds}s`
      : popup.trigger.type === 'scroll'
        ? 'at 50% scroll'
        : 'on exit intent';
  const cap =
    popup.frequency.type === 'session'
      ? 'once per visit'
      : `once per ${popup.frequency.days} day${popup.frequency.days === 1 ? '' : 's'}`;
  return `${pages} · ${trigger} · ${cap}`;
}

/** A copy placed right after the original, switched off so it never goes live by accident. */
export function duplicatePopup(items: readonly Popup[], id: string, newId: string): Popup[] {
  const index = items.findIndex((p) => p.id === id);
  const source = items[index];
  if (!source) return [...items];
  const copy: Popup = {
    ...source,
    id: newId,
    name: `Copy of ${source.name}`.slice(0, 60),
    isActive: false,
  };
  return [...items.slice(0, index + 1), copy, ...items.slice(index + 1)];
}

/** Inserts or replaces by id; a new popup goes last (lowest priority). */
export function upsertPopup(items: readonly Popup[], popup: Popup): Popup[] {
  return items.some((p) => p.id === popup.id)
    ? items.map((p) => (p.id === popup.id ? popup : p))
    : [...items, popup];
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

export interface PopupFormValues {
  name: string;
  imageUrl: string;
  aspectRatio: PopupAspectRatio;
  ctaLabel: string;
  ctaLink: string;
  pages: PopupPage[];
  triggerType: Popup['trigger']['type'];
  triggerSeconds: string;
  frequencyType: Popup['frequency']['type'];
  frequencyDays: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export type PopupFormField = keyof PopupFormValues;
export type PopupFormErrors = Partial<Record<PopupFormField, string>>;

export const emptyPopupForm = (): PopupFormValues => ({
  name: '',
  imageUrl: '',
  aspectRatio: '1:1',
  ctaLabel: '',
  ctaLink: '',
  pages: ['all'],
  triggerType: 'delay',
  triggerSeconds: '8',
  frequencyType: 'days',
  frequencyDays: '7',
  startsAt: '',
  endsAt: '',
  isActive: true,
});

export function popupToForm(popup: Popup): PopupFormValues {
  return {
    name: popup.name,
    imageUrl: popup.imageUrl,
    aspectRatio: popup.aspectRatio,
    ctaLabel: popup.ctaLabel ?? '',
    ctaLink: popup.ctaLink ?? '',
    pages: [...popup.pages],
    triggerType: popup.trigger.type,
    triggerSeconds: popup.trigger.type === 'delay' ? String(popup.trigger.seconds) : '8',
    frequencyType: popup.frequency.type,
    frequencyDays: popup.frequency.type === 'days' ? String(popup.frequency.days) : '7',
    startsAt: isoToDhakaDate(popup.startsAt),
    endsAt: isoToDhakaDate(popup.endsAt),
    isActive: popup.isActive,
  };
}

/** "All pages" replaces the specific ones and vice versa. */
export function togglePopupPage(pages: readonly PopupPage[], page: PopupPage): PopupPage[] {
  if (pages.includes(page)) return pages.filter((p) => p !== page);
  if (page === 'all') return ['all'];
  return [...pages.filter((p) => p !== 'all'), page];
}

// Schema paths that don't share the form field's name.
const PATH_TO_FIELD: Record<string, PopupFormField> = {
  'trigger.seconds': 'triggerSeconds',
  'frequency.days': 'frequencyDays',
};

const FORM_FIELDS = new Set(Object.keys(emptyPopupForm()));

function toField(path: string): PopupFormField | null {
  const root = path.split('.')[0] ?? '';
  return PATH_TO_FIELD[path] ?? (FORM_FIELDS.has(root) ? (root as PopupFormField) : null);
}

export type PopupFormResult = { ok: true; popup: Popup } | { ok: false; errors: PopupFormErrors };

/** Parses the form with the shared schema the API applies. */
export function popupFormToPopup(form: PopupFormValues, id: string): PopupFormResult {
  const candidate = {
    id,
    name: form.name,
    imageUrl: form.imageUrl,
    aspectRatio: form.aspectRatio,
    ctaLabel: form.ctaLabel,
    ctaLink: form.ctaLink.trim() || null,
    pages: form.pages,
    trigger:
      form.triggerType === 'delay'
        ? { type: 'delay', seconds: Number(form.triggerSeconds) }
        : { type: form.triggerType },
    frequency:
      form.frequencyType === 'days'
        ? { type: 'days', days: Number(form.frequencyDays) }
        : { type: 'session' },
    startsAt: form.startsAt ? dhakaDayStart(form.startsAt) : null,
    endsAt: form.endsAt ? dhakaDayEnd(form.endsAt) : null,
    isActive: form.isActive,
  };
  const parsed = PopupsSettingsSchema.safeParse({ items: [candidate] });
  const errors: PopupFormErrors = {};
  if (parsed.success) {
    const popup = parsed.data.items[0]!;
    // The link makes the button; its text is optional (storefront says "Shop Now").
    if (popup.ctaLabel && !popup.ctaLink) errors.ctaLink = 'Add a link for the button';
    if (Object.keys(errors).length === 0) return { ok: true, popup };
    return { ok: false, errors };
  }
  for (const issue of parsed.error.issues) {
    const field = toField(issue.path.slice(2).join('.'));
    if (field && !errors[field]) {
      errors[field] =
        field === 'triggerSeconds'
          ? 'Use 1–120 seconds'
          : field === 'frequencyDays'
            ? 'Use 1–365 days'
            : field === 'pages'
              ? 'Pick at least one page'
              : field === 'imageUrl'
                ? 'Choose an image'
                : issue.message;
    }
  }
  return { ok: false, errors };
}

/** Field errors the API sent for one popup (`items.<i>.<field>`). */
export function popupServerErrors(error: unknown, index: number): PopupFormErrors {
  if (!(error instanceof ApiError)) return {};
  const list = (error.details as { errors?: unknown } | null)?.errors;
  if (!Array.isArray(list)) return {};
  const errors: PopupFormErrors = {};
  for (const item of list as { field?: unknown; message?: unknown }[]) {
    if (typeof item.field !== 'string' || typeof item.message !== 'string') continue;
    const [root, i, ...rest] = item.field.split('.');
    if (root !== 'items' || Number(i) !== index) continue;
    const field = toField(rest.join('.'));
    if (field) errors[field] ??= item.message;
  }
  return errors;
}
