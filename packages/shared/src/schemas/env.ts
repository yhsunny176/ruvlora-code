import { z } from 'zod';

const emptyStringToUndefined = (val: unknown): unknown => {
  if (typeof val !== 'string') {
    return val;
  }
  const trimmed = val.trim();
  return trimmed.length === 0 ? undefined : trimmed;
};

const optionalHttpUrlSchema = z.preprocess(
  emptyStringToUndefined,
  z
    .string()
    .url()
    .refine((value) => /^https?:\/\//i.test(value), { message: 'URL must use http:// or https://' })
    .optional(),
);

const optionalNonEmptyStringSchema = z.preprocess(
  emptyStringToUndefined,
  z.string().min(1).optional(),
);

const LOCALHOST_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]']);

export function isLocalhostUrl(value: string): boolean {
  const match = /^https?:\/\/(?:[^/@]+@)?(\[[^\]]+\]|[^/:?#]+)/i.exec(value.trim());
  const hostname = match?.[1]?.toLowerCase();
  return hostname !== undefined && LOCALHOST_HOSTNAMES.has(hostname);
}

export const WebEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: optionalHttpUrlSchema,
  NEXT_PUBLIC_SITE_URL: optionalHttpUrlSchema,
  NEXT_PUBLIC_MEDIA_URL: optionalHttpUrlSchema,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalNonEmptyStringSchema,
});

export const AdminEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: optionalHttpUrlSchema,
  NEXT_PUBLIC_SUPABASE_URL: optionalHttpUrlSchema,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalNonEmptyStringSchema,
  NEXT_PUBLIC_MEDIA_URL: optionalHttpUrlSchema,
  /** Customer storefront origin, for "view on storefront" links (e.g. https://ruvlora.com). */
  NEXT_PUBLIC_STOREFRONT_URL: optionalHttpUrlSchema,
});

export type WebEnv = z.infer<typeof WebEnvSchema>;
export type AdminEnv = z.infer<typeof AdminEnvSchema>;

const WEB_URL_KEYS = [
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_SITE_URL',
  'NEXT_PUBLIC_MEDIA_URL',
] as const;

const ADMIN_URL_KEYS = [
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_MEDIA_URL',
  'NEXT_PUBLIC_STOREFRONT_URL',
] as const;

/**
 * Vercel production, or a production build of a public site (Docker on the VPS never sets
 * VERCEL_ENV). Local prod builds for E2E serve the site from localhost and stay allowed.
 */
function isPublicProduction(input: Record<string, string | undefined>, siteUrl?: string): boolean {
  if (input['VERCEL_ENV'] === 'production') return true;
  return input['NODE_ENV'] === 'production' && Boolean(siteUrl) && !isLocalhostUrl(siteUrl ?? '');
}

function assertNoLocalhostInProduction(
  parsed: Record<string, string | undefined>,
  urlKeys: readonly string[],
): void {
  const offendingKeys = urlKeys.filter((key) => {
    const value = parsed[key];
    return typeof value === 'string' && isLocalhostUrl(value);
  });

  if (offendingKeys.length > 0) {
    throw new Error(
      `Invalid production environment configuration: ${offendingKeys.join(', ')} cannot point to localhost or loopback addresses in a production deployment.`,
    );
  }
}

export function parseWebEnv(input: Record<string, string | undefined>): WebEnv {
  const parsed = WebEnvSchema.parse(input);
  if (isPublicProduction(input, parsed.NEXT_PUBLIC_SITE_URL)) {
    assertNoLocalhostInProduction(parsed, WEB_URL_KEYS);
  }
  return parsed;
}

export function parseAdminEnv(input: Record<string, string | undefined>): AdminEnv {
  const parsed = AdminEnvSchema.parse(input);
  if (isPublicProduction(input, parsed.NEXT_PUBLIC_STOREFRONT_URL)) {
    assertNoLocalhostInProduction(parsed, ADMIN_URL_KEYS);
  }
  return parsed;
}
