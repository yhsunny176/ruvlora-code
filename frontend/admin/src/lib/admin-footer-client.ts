import {
  DEFAULT_FOOTER_SETTINGS,
  FooterSettingsSchema,
  SocialNetworkEnum,
  type FooterSettings,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const adminFooterKeys = { footer: ['admin', 'settings', 'footer'] as const };

/** The saved footer, or null when none is saved yet (the storefront then shows its built-in one). */
export async function fetchFooterSettings(): Promise<FooterSettings | null> {
  const data = await adminApiFetch<{ footer?: unknown } | null>('/settings/public');
  const parsed = FooterSettingsSchema.safeParse(data?.footer);
  return parsed.success ? parsed.data : null;
}

export async function saveFooterSettings(input: FooterSettings): Promise<FooterSettings> {
  await adminApiFetch<unknown>('/settings/admin/footer', {
    method: 'PUT',
    body: JSON.stringify({ value: input }),
  });
  return input;
}

export type SocialNetwork = FooterSettings['socialLinks'][number]['network'];
export const SOCIAL_NETWORKS = SocialNetworkEnum.options;
export interface FooterLinkRow {
  label: string;
  href: string;
}

export interface FooterFormValues {
  tagline: string;
  phone: string;
  /** One address line per row. */
  addressLines: string;
  /** Empty = not shown. */
  social: Record<SocialNetwork, string>;
  informationLinks: FooterLinkRow[];
  usefulLinks: FooterLinkRow[];
}

/** Errors keyed by field: `tagline`, `social.facebook`, `usefulLinks.1.href`, ... */
export type FooterFormErrors = Partial<Record<string, string>>;

export function footerToForm(saved: FooterSettings | null): FooterFormValues {
  const footer = saved ?? DEFAULT_FOOTER_SETTINGS;
  const social = Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n, ''])) as Record<
    SocialNetwork,
    string
  >;
  for (const link of footer.socialLinks) social[link.network] = link.url;
  return {
    tagline: footer.tagline ?? '',
    phone: footer.phone ?? '',
    addressLines: footer.addressLines.join('\n'),
    social,
    informationLinks: footer.informationLinks.map((l) => ({ ...l })),
    usefulLinks: footer.usefulLinks.map((l) => ({ ...l })),
  };
}

export type FooterFormResult =
  { ok: true; input: FooterSettings } | { ok: false; errors: FooterFormErrors };

/** Indices of rows with any text; fully blank rows are dropped, not errors. */
const filledIndices = (rows: FooterLinkRow[]): number[] =>
  rows.flatMap((r, i) => (r.label.trim() !== '' || r.href.trim() !== '' ? [i] : []));

/** Parses the form with the shared schema the API applies; blank rows and URLs are dropped. */
export function footerFormToInput(form: FooterFormValues): FooterFormResult {
  const socialLinks = SOCIAL_NETWORKS.filter((n) => form.social[n].trim() !== '').map(
    (network) => ({ network, url: form.social[network] }),
  );
  const kept = {
    informationLinks: filledIndices(form.informationLinks),
    usefulLinks: filledIndices(form.usefulLinks),
  };
  const parsed = FooterSettingsSchema.safeParse({
    tagline: form.tagline,
    phone: form.phone,
    addressLines: form.addressLines
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
    socialLinks,
    informationLinks: kept.informationLinks.map((i) => form.informationLinks[i]),
    usefulLinks: kept.usefulLinks.map((i) => form.usefulLinks[i]),
  });
  if (parsed.success) return { ok: true, input: parsed.data };

  const errors: FooterFormErrors = {};
  for (const issue of parsed.error.issues) {
    const [field, index, ...rest] = issue.path;
    let key = issue.path.join('.');
    if (field === 'addressLines') key = 'addressLines';
    else if (field === 'socialLinks' && typeof index === 'number')
      key = `social.${socialLinks[index]?.network}`;
    else if ((field === 'informationLinks' || field === 'usefulLinks') && typeof index === 'number')
      key = [field, kept[field][index], ...rest].join('.');
    errors[key] ??=
      field === 'addressLines' && issue.code === 'too_big' ? 'Up to 3 lines' : issue.message;
  }
  return { ok: false, errors };
}
