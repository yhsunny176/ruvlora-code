function parseOrigin(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : null;
  } catch {
    return null;
  }
}

export interface AdminCspEnv {
  NODE_ENV?: string | undefined;
  VERCEL?: string | undefined;
  VERCEL_ENV?: string | undefined;
  NEXT_PUBLIC_SITE_URL?: string | undefined;
  NEXT_PUBLIC_API_URL?: string | undefined;
  NEXT_PUBLIC_SUPABASE_URL?: string | undefined;
  NEXT_PUBLIC_MEDIA_URL?: string | undefined;
  NEXT_PUBLIC_GLITCHTIP_DSN?: string | undefined;
}

// NEXT_PUBLIC_* must be read by name so Next inlines them into the proxy bundle.
const processEnv: AdminCspEnv = {
  NODE_ENV: process.env.NODE_ENV,
  VERCEL: process.env.VERCEL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL,
  NEXT_PUBLIC_GLITCHTIP_DSN: process.env.NEXT_PUBLIC_GLITCHTIP_DSN,
};

export function createNonce(): string {
  return btoa(crypto.randomUUID());
}

/**
 * Admin CSP with a per-request script nonce (F-17): no 'unsafe-inline' for scripts.
 * 'strict-dynamic' lets nonced scripts load others (Turnstile's api.js is added from JS).
 */
export function buildAdminCsp(nonce: string, env: AdminCspEnv = processEnv): string {
  const apiOrigin = parseOrigin(env.NEXT_PUBLIC_API_URL);
  const supabaseOrigin = parseOrigin(env.NEXT_PUBLIC_SUPABASE_URL);
  const mediaOrigin = parseOrigin(env.NEXT_PUBLIC_MEDIA_URL);
  // URL.origin drops the DSN's public key: https://errors.example.com.
  const errorTrackingOrigin = parseOrigin(env.NEXT_PUBLIC_GLITCHTIP_DSN);
  const isDev = env.NODE_ENV !== 'production';
  // Vercel, or the VPS build whose public site URL is https (localhost prod builds stay http).
  const isHttpsSite =
    env.VERCEL === '1' ||
    Boolean(env.VERCEL_ENV) ||
    Boolean(env.NEXT_PUBLIC_SITE_URL?.trim().startsWith('https://'));

  const optional = (origin: string | null): string[] => (origin ? [origin] : []);
  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    [
      'script-src',
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      'https://challenges.cloudflare.com',
    ].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    ['img-src', "'self'", 'data:', 'blob:', ...optional(mediaOrigin)].join(' '),
    [
      'connect-src',
      "'self'",
      'https://challenges.cloudflare.com',
      ...optional(apiOrigin),
      ...optional(supabaseOrigin),
      ...optional(mediaOrigin),
      ...optional(errorTrackingOrigin),
    ].join(' '),
    'frame-src https://challenges.cloudflare.com',
    ...(isHttpsSite ? ['upgrade-insecure-requests'] : []),
  ];
  return directives.join('; ');
}
