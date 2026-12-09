import { GeneralSettingsSchema, type GeneralSettings } from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const adminSettingsKeys = {
  general: ['admin', 'settings', 'general'] as const,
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

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

export const SETTINGS_TABS = [{ id: 'general', label: 'General' }] as const;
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
// Invoice
// ---------------------------------------------------------------------------

export interface InvoiceStore {
  name: string;
  email: string;
  address: string | null;
}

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
