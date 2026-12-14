import {
  AdminBannerCreateSchema,
  AdminBannerListSchema,
  AdminBannerSchema,
  type AdminBanner,
  type AdminBannerCreate,
  type AdminBannerUpdate,
  type BannerLocation,
  type BannerStatus,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';
import { dhakaDayEnd, dhakaDayStart, isoToDhakaDate } from './admin-coupons-client';
import { formatListDate } from './product-list-format';

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminBannerKeys = {
  all: ['admin', 'banners'] as const,
};

function parseOrThrow<T>(
  schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } },
  value: unknown,
  what: string,
): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new Error(`The server sent ${what} in an unexpected format.`);
}

export async function listAdminBanners(): Promise<AdminBanner[]> {
  const data = await adminApiFetch<unknown>('/admin/banners');
  return parseOrThrow(AdminBannerListSchema, data, 'the banner list').items;
}

export async function createAdminBanner(input: AdminBannerCreate): Promise<AdminBanner> {
  const data = await adminApiFetch<unknown>('/admin/banners', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return parseOrThrow(AdminBannerSchema, data, 'the banner');
}

export async function updateAdminBanner(
  id: string,
  input: AdminBannerUpdate,
): Promise<AdminBanner> {
  const data = await adminApiFetch<unknown>(`/admin/banners/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return parseOrThrow(AdminBannerSchema, data, 'the banner');
}

export async function setAdminBannerActive(id: string, isActive: boolean): Promise<AdminBanner> {
  const data = await adminApiFetch<unknown>(`/admin/banners/${id}/active`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
  return parseOrThrow(AdminBannerSchema, data, 'the banner');
}

export async function deleteAdminBanner(id: string): Promise<void> {
  await adminApiFetch<unknown>(`/admin/banners/${id}`, { method: 'DELETE' });
}

/** Saves the full order of one location; returns every banner in its new order. */
export async function reorderAdminBanners(
  displayLocation: BannerLocation,
  ids: string[],
): Promise<AdminBanner[]> {
  const data = await adminApiFetch<unknown>('/admin/banners/reorder', {
    method: 'PUT',
    body: JSON.stringify({ displayLocation, ids }),
  });
  return parseOrThrow(AdminBannerListSchema, data, 'the banner list').items;
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export const BANNER_LOCATIONS: ReadonlyArray<{ id: BannerLocation; label: string }> = [
  { id: 'hero', label: 'Hero Slider' },
  { id: 'promotion', label: 'Promotion' },
];

export const BANNER_STATUS_LABELS: Record<BannerStatus, string> = {
  live: 'Live',
  scheduled: 'Scheduled',
  expired: 'Expired',
  inactive: 'Inactive',
};

export function formatBannerSchedule(banner: AdminBanner): string {
  const from = banner.validFrom ? formatListDate(banner.validFrom) : null;
  const until = banner.validUntil ? formatListDate(banner.validUntil) : null;
  if (from && until) return `${from} – ${until}`;
  if (until) return `Until ${until}`;
  if (from) return `From ${from}`;
  return 'Always';
}

/** One location's banners in display order. */
export function bannersForLocation(
  items: readonly AdminBanner[],
  location: BannerLocation,
): AdminBanner[] {
  return items
    .filter((b) => b.displayLocation === location)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Replaces one location's banners with `ordered`, renumbering sortOrder; others untouched. */
export function applyBannerOrder(
  items: readonly AdminBanner[],
  location: BannerLocation,
  ordered: readonly AdminBanner[],
): AdminBanner[] {
  return [
    ...items.filter((b) => b.displayLocation !== location),
    ...ordered.map((b, index) => ({ ...b, sortOrder: index })),
  ];
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

export interface BannerFormValues {
  title: string;
  subtitle: string;
  buttonText: string;
  linkUrl: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  displayLocation: BannerLocation;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

export type BannerFormField = keyof BannerFormValues;

export const emptyBannerForm = (location: BannerLocation = 'hero'): BannerFormValues => ({
  title: '',
  subtitle: '',
  buttonText: '',
  linkUrl: '',
  desktopImageUrl: '',
  mobileImageUrl: '',
  displayLocation: location,
  validFrom: '',
  validUntil: '',
  isActive: true,
});

export function bannerToForm(banner: AdminBanner): BannerFormValues {
  return {
    title: banner.title,
    subtitle: banner.subtitle ?? '',
    buttonText: banner.buttonText ?? '',
    linkUrl: banner.linkUrl ?? '',
    desktopImageUrl: banner.desktopImageUrl,
    mobileImageUrl: banner.mobileImageUrl ?? '',
    displayLocation: banner.displayLocation === 'promotion' ? 'promotion' : 'hero',
    validFrom: isoToDhakaDate(banner.validFrom),
    validUntil: isoToDhakaDate(banner.validUntil),
    isActive: banner.isActive,
  };
}

export type BannerFormResult =
  | { ok: true; input: AdminBannerCreate }
  | { ok: false; errors: Partial<Record<BannerFormField, string>> };

/** Parses the form with the same shared rules the API applies. */
export function bannerFormToInput(form: BannerFormValues): BannerFormResult {
  const parsed = AdminBannerCreateSchema.safeParse({
    title: form.title,
    subtitle: form.subtitle,
    buttonText: form.buttonText,
    linkUrl: form.linkUrl,
    desktopImageUrl: form.desktopImageUrl,
    mobileImageUrl: form.mobileImageUrl.trim() || null,
    displayLocation: form.displayLocation,
    validFrom: form.validFrom ? dhakaDayStart(form.validFrom) : null,
    validUntil: form.validUntil ? dhakaDayEnd(form.validUntil) : null,
    isActive: form.isActive,
  });
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: Partial<Record<BannerFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && field in form && !errors[field as BannerFormField]) {
      errors[field as BannerFormField] = issue.message;
    }
  }
  return { ok: false, errors };
}
