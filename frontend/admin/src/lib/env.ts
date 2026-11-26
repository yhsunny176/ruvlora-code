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
