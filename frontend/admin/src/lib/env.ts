import { parseAdminEnv, type AdminEnv } from '@ruvlora/shared';

export function getAdminEnv(overrides?: Record<string, string | undefined>): AdminEnv {
  return parseAdminEnv({
    NEXT_PUBLIC_API_URL:
      overrides && 'NEXT_PUBLIC_API_URL' in overrides
        ? overrides['NEXT_PUBLIC_API_URL']
        : process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SUPABASE_URL:
      overrides && 'NEXT_PUBLIC_SUPABASE_URL' in overrides
        ? overrides['NEXT_PUBLIC_SUPABASE_URL']
        : process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      overrides && 'NEXT_PUBLIC_SUPABASE_ANON_KEY' in overrides
        ? overrides['NEXT_PUBLIC_SUPABASE_ANON_KEY']
        : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_MEDIA_URL:
      overrides && 'NEXT_PUBLIC_MEDIA_URL' in overrides
        ? overrides['NEXT_PUBLIC_MEDIA_URL']
        : process.env.NEXT_PUBLIC_MEDIA_URL,
    NEXT_PUBLIC_STOREFRONT_URL:
      overrides && 'NEXT_PUBLIC_STOREFRONT_URL' in overrides
        ? overrides['NEXT_PUBLIC_STOREFRONT_URL']
        : process.env.NEXT_PUBLIC_STOREFRONT_URL,
    VERCEL_ENV:
      overrides && 'VERCEL_ENV' in overrides ? overrides['VERCEL_ENV'] : process.env.VERCEL_ENV,
    NODE_ENV: overrides && 'NODE_ENV' in overrides ? overrides['NODE_ENV'] : process.env.NODE_ENV,
  });
}

export function resolveAdminApiBaseUrl(
  overrides?: Record<string, string | undefined>,
): string | undefined {
  const env = getAdminEnv(overrides);
  if (env.NEXT_PUBLIC_API_URL) {
    return env.NEXT_PUBLIC_API_URL;
  }

  const nodeEnv =
    overrides && 'NODE_ENV' in overrides ? overrides['NODE_ENV'] : process.env.NODE_ENV;

  return nodeEnv !== 'production' ? 'http://localhost:4000' : undefined;
}

/**
 * Customer storefront product page for a slug. Falls back to the local web app outside
 * production; returns `null` in production when NEXT_PUBLIC_STOREFRONT_URL is not set.
 */
export function storefrontProductUrl(
  slug: string,
  overrides?: Record<string, string | undefined>,
): string | null {
  const env = getAdminEnv(overrides);
  const nodeEnv =
    overrides && 'NODE_ENV' in overrides ? overrides['NODE_ENV'] : process.env.NODE_ENV;
  const origin =
    env.NEXT_PUBLIC_STOREFRONT_URL ?? (nodeEnv !== 'production' ? 'http://localhost:3000' : null);
  return origin ? `${origin.replace(/\/+$/, '')}/product/${encodeURIComponent(slug)}` : null;
}
