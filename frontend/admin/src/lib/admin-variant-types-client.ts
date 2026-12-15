import {
  DEFAULT_VARIANT_TYPE_COPY,
  VariantTypesSettingsSchema,
  type VariantTypesSettings,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const adminVariantTypesKeys = { copy: ['admin', 'settings', 'variant_types'] as const };
export const VARIANT_TYPE_COPY_MAX = 400;

export type VariantTypeKey = keyof VariantTypesSettings;
export type VariantTypeCopyErrors = Partial<Record<VariantTypeKey, string>>;

/** The saved texts, or the owner-confirmed defaults when nothing valid is saved yet. */
export async function fetchVariantTypesSettings(): Promise<VariantTypesSettings> {
  const data = await adminApiFetch<{ variant_types?: unknown } | null>('/settings/public');
  const parsed = VariantTypesSettingsSchema.safeParse(data?.variant_types);
  return parsed.success ? parsed.data : DEFAULT_VARIANT_TYPE_COPY;
}

export async function saveVariantTypesSettings(
  input: VariantTypesSettings,
): Promise<VariantTypesSettings> {
  await adminApiFetch<unknown>('/settings/admin/variant_types', {
    method: 'PUT',
    body: JSON.stringify({ value: input }),
  });
  return input;
}

export type VariantTypeCopyResult =
  { ok: true; input: VariantTypesSettings } | { ok: false; errors: VariantTypeCopyErrors };

/** Parses the form with the shared schema the API applies (trimmed, <= 400 each, empty allowed). */
export function variantTypeCopyToInput(values: VariantTypesSettings): VariantTypeCopyResult {
  const parsed = VariantTypesSettingsSchema.safeParse(values);
  if (parsed.success) return { ok: true, input: parsed.data };
  const errors: VariantTypeCopyErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as VariantTypeKey;
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}
