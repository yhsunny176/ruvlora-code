import {
  DeliveryZoneSchema,
  GeneralSettingsSchema,
  RedirectInputSchema,
  SeoSettingsSchema,
  type AdminRedirect,
  type GeneralSettings,
  type SeoSettings,
  type RedirectInput,
  type RedirectPatch,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminSettingsKeys = {
  general: ['admin', 'settings', 'general'] as const,
  seo: ['admin', 'settings', 'seo'] as const,
  deliveryZones: ['admin', 'settings', 'delivery-zones'] as const,
  redirects: ['admin', 'settings', 'redirects'] as const,
};

/**
 * The saved General settings, or null when none are saved yet. Read from the public endpoint so
 * every role (staff printing invoices too) gets the same validated value.
 */
export async function fetchGeneralSettings(): Promise<GeneralSettings | null> {
  const data = await adminApiFetch<{ general?: unknown } | null>('/settings/public');
  const parsed = GeneralSettingsSchema.safeParse(data?.general);
  return parsed.success ? parsed.data : null;
}

export async function saveGeneralSettings(input: GeneralSettings): Promise<GeneralSettings> {
  await adminApiFetch<unknown>('/settings/admin/general', {
    method: 'PUT',
    body: JSON.stringify({ value: input }),
  });
  return input;
}

/** The saved SEO & tracking settings, or null when none are saved yet. */
export async function fetchSeoSettings(): Promise<SeoSettings | null> {
  const data = await adminApiFetch<{ seo?: unknown } | null>('/settings/public');
  const parsed = SeoSettingsSchema.safeParse(data?.seo);
  return parsed.success ? parsed.data : null;
}

export async function saveSeoSettings(input: SeoSettings): Promise<SeoSettings> {
  await adminApiFetch<unknown>('/settings/admin/seo', {
    method: 'PUT',
    body: JSON.stringify({ value: input }),
  });
  return input;
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

export const SETTINGS_TABS = [
  { id: 'general', label: 'General' },
  { id: 'delivery', label: 'Delivery Zones' },
  { id: 'redirects', label: 'Redirects' },
  { id: 'seo', label: 'SEO & Tracking' },
] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number]['id'];

export function settingsTabFrom(value: string | null): SettingsTab {
  return SETTINGS_TABS.find((t) => t.id === value)?.id ?? 'general';
}

// ---------------------------------------------------------------------------
// General form
// ---------------------------------------------------------------------------

export type GeneralFormValues = { [K in keyof GeneralSettings]-?: string };
export type GeneralFormField = keyof GeneralFormValues;

export const emptyGeneralForm = (): GeneralFormValues => ({
  storeName: '',
  logoUrl: '',
  supportPhone: '',
  supportEmail: '',
  address: '',
  invoiceAddress: '',
});

export function generalToForm(general: GeneralSettings | null): GeneralFormValues {
  if (!general) return emptyGeneralForm();
  return {
    storeName: general.storeName,
    logoUrl: general.logoUrl ?? '',
    supportPhone: general.supportPhone ?? '',
    supportEmail: general.supportEmail ?? '',
    address: general.address ?? '',
    invoiceAddress: general.invoiceAddress ?? '',
  };
}

export type GeneralFormResult =
  | { ok: true; input: GeneralSettings }
  | { ok: false; errors: Partial<Record<GeneralFormField, string>> };

/** Parses the form with the same shared schema the API applies. */
export function generalFormToInput(form: GeneralFormValues): GeneralFormResult {
  const parsed = GeneralSettingsSchema.safeParse({ ...form, logoUrl: form.logoUrl.trim() || null });
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: Partial<Record<GeneralFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && field in form && !errors[field as GeneralFormField]) {
      errors[field as GeneralFormField] = issue.message;
    }
  }
  return { ok: false, errors };
}

// ---------------------------------------------------------------------------
// SEO form
// ---------------------------------------------------------------------------

export type SeoFormValues = { [K in keyof SeoSettings]-?: string };
export type SeoFormField = keyof SeoFormValues;

export const emptySeoForm = (): SeoFormValues => ({
  titleTemplate: '%s | Ruvlora',
  defaultMetaTitle: 'Ruvlora — Authentic Perfumes at Affordable Prices',
  defaultMetaDescription:
    'Discover authentic designer, niche, and artisanal perfumes in Bangladesh. Cash on Delivery (BDT) across all 64 districts.',
  ogImageUrl: '',
  ga4MeasurementId: '',
  gtmContainerId: '',
  metaPixelId: '',
});

export function seoToForm(seo: SeoSettings | null): SeoFormValues {
  if (!seo) return emptySeoForm();
  return {
    titleTemplate: seo.titleTemplate,
    defaultMetaTitle: seo.defaultMetaTitle,
    defaultMetaDescription: seo.defaultMetaDescription,
    ogImageUrl: seo.ogImageUrl ?? '',
    ga4MeasurementId: seo.ga4MeasurementId ?? '',
    gtmContainerId: seo.gtmContainerId ?? '',
    metaPixelId: seo.metaPixelId ?? '',
  };
}

export type SeoFormResult =
  { ok: true; input: SeoSettings } | { ok: false; errors: Partial<Record<SeoFormField, string>> };

/** Parses the form with the shared schema the API applies (IDs uppercased: G-/GTM- are). */
export function seoFormToInput(form: SeoFormValues): SeoFormResult {
  const parsed = SeoSettingsSchema.safeParse({
    ...form,
    ogImageUrl: form.ogImageUrl.trim() || null,
    ga4MeasurementId: form.ga4MeasurementId.toUpperCase(),
    gtmContainerId: form.gtmContainerId.toUpperCase(),
  });
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: Partial<Record<SeoFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    errors[issue.path[0] as SeoFormField] ??= issue.message;
  }
  return { ok: false, errors };
}

// ---------------------------------------------------------------------------
// Delivery zones
// ---------------------------------------------------------------------------

/** A delivery zone as the API returns it (charge is a Postgres numeric string). */
export interface AdminDeliveryZone {
  id: string;
  name: string;
  charge: string;
  coverageAreas: string | null;
  estimatedDeliveryDays: string;
  isActive: boolean;
}

export type DeliveryZonePatch = Partial<{
  charge: number;
  coverageAreas: string | null;
  estimatedDeliveryDays: string;
  isActive: boolean;
}>;

export function fetchDeliveryZones(): Promise<AdminDeliveryZone[]> {
  return adminApiFetch<AdminDeliveryZone[]>('/settings/admin/delivery-zones');
}

export function updateDeliveryZone(
  id: string,
  patch: DeliveryZonePatch,
): Promise<AdminDeliveryZone> {
  return adminApiFetch<AdminDeliveryZone>(`/settings/admin/delivery-zones/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

/** The name is not editable: checkout matches addresses to zones by it. */
export type ZoneFormValues = {
  charge: string;
  coverageAreas: string;
  estimatedDeliveryDays: string;
};
export type ZoneFormField = keyof ZoneFormValues;

export const zoneToForm = (zone: AdminDeliveryZone): ZoneFormValues => ({
  charge: String(Number(zone.charge)),
  coverageAreas: zone.coverageAreas ?? '',
  estimatedDeliveryDays: zone.estimatedDeliveryDays,
});

const ZoneFormSchema = DeliveryZoneSchema.pick({ charge: true, estimatedDeliveryDays: true });

export type ZoneFormResult =
  | { ok: true; input: Required<Omit<DeliveryZonePatch, 'isActive'>> }
  | { ok: false; errors: Partial<Record<ZoneFormField, string>> };

/** Validates the edit form with the shared zone schema the API applies. */
export function zoneFormToInput(form: ZoneFormValues): ZoneFormResult {
  const errors: Partial<Record<ZoneFormField, string>> = {};
  const charge = form.charge.trim() === '' ? Number.NaN : Number(form.charge);
  if (!Number.isFinite(charge)) errors.charge = 'Enter the charge in taka';

  const parsed = ZoneFormSchema.safeParse({
    charge: Number.isFinite(charge) ? charge : 0,
    estimatedDeliveryDays: form.estimatedDeliveryDays.trim(),
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as ZoneFormField;
      errors[field] ??= issue.message;
    }
  }
  if (!parsed.success || errors.charge) return { ok: false, errors };

  return {
    ok: true,
    input: { ...parsed.data, coverageAreas: form.coverageAreas.trim() || null },
  };
}

// ---------------------------------------------------------------------------
// Redirects
// ---------------------------------------------------------------------------

export function fetchRedirects(): Promise<AdminRedirect[]> {
  return adminApiFetch<AdminRedirect[]>('/settings/admin/redirects');
}

export function createRedirect(input: RedirectInput): Promise<AdminRedirect> {
  return adminApiFetch<AdminRedirect>('/settings/admin/redirects', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateRedirect(id: string, patch: RedirectPatch): Promise<AdminRedirect> {
  return adminApiFetch<AdminRedirect>(`/settings/admin/redirects/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function deleteRedirect(id: string): Promise<unknown> {
  return adminApiFetch<unknown>(`/settings/admin/redirects/${id}`, { method: 'DELETE' });
}

export type RedirectFormValues = {
  sourcePath: string;
  targetPath: string;
  statusCode: '301' | '302';
};
export type RedirectFormField = keyof RedirectFormValues;

export const redirectToForm = (redirect?: AdminRedirect): RedirectFormValues => ({
  sourcePath: redirect?.sourcePath ?? '',
  targetPath: redirect?.targetPath ?? '',
  statusCode: redirect?.statusCode === 302 ? '302' : '301',
});

export type RedirectFormResult =
  | { ok: true; input: Omit<RedirectInput, 'isActive'> }
  | { ok: false; errors: Partial<Record<RedirectFormField, string>> };

/** Validates with the shared schema the API applies (path rules + no self-loop). */
export function redirectFormToInput(form: RedirectFormValues): RedirectFormResult {
  const parsed = RedirectInputSchema.safeParse({ ...form, statusCode: Number(form.statusCode) });
  if (parsed.success) {
    const { isActive: _ignored, ...input } = parsed.data;
    return { ok: true, input };
  }
  const errors: Partial<Record<RedirectFormField, string>> = {};
  for (const issue of parsed.error.issues) {
    errors[issue.path[0] as RedirectFormField] ??= issue.message;
  }
  return { ok: false, errors };
}

// ---------------------------------------------------------------------------
// Invoice
// ---------------------------------------------------------------------------

export type { InvoiceStore } from '@ruvlora/shared';
import type { InvoiceStore } from '@ruvlora/shared';

/** Store details for printed invoices; the invoice address wins over the shop address. */
export function invoiceStoreFrom(
  general: GeneralSettings | null | undefined,
  fallback: InvoiceStore,
): InvoiceStore {
  if (!general) return fallback;
  return {
    name: general.storeName,
    email: general.supportEmail ?? fallback.email,
    address: general.invoiceAddress ?? general.address ?? fallback.address,
  };
}
