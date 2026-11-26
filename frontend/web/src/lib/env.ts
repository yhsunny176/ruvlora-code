import { parseWebEnv, type WebEnv } from '@ruvlora/shared';

export function getWebEnv(overrides?: Record<string, string | undefined>): WebEnv {
  return parseWebEnv({
    NEXT_PUBLIC_API_URL:
      overrides && 'NEXT_PUBLIC_API_URL' in overrides
        ? overrides['NEXT_PUBLIC_API_URL']
        : process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SITE_URL:
      overrides && 'NEXT_PUBLIC_SITE_URL' in overrides
        ? overrides['NEXT_PUBLIC_SITE_URL']
        : process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_MEDIA_URL:
      overrides && 'NEXT_PUBLIC_MEDIA_URL' in overrides
        ? overrides['NEXT_PUBLIC_MEDIA_URL']
        : process.env.NEXT_PUBLIC_MEDIA_URL,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY:
      overrides && 'NEXT_PUBLIC_TURNSTILE_SITE_KEY' in overrides
        ? overrides['NEXT_PUBLIC_TURNSTILE_SITE_KEY']
        : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    VERCEL_ENV:
      overrides && 'VERCEL_ENV' in overrides ? overrides['VERCEL_ENV'] : process.env.VERCEL_ENV,
    NODE_ENV: overrides && 'NODE_ENV' in overrides ? overrides['NODE_ENV'] : process.env.NODE_ENV,
  });
}
