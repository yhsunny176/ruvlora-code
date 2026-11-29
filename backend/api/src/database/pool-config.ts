/** Default pool size on a long-running server (VPS / Docker). */
export const SERVER_POOL_MAX = 20;
/**
 * Default pool size on Vercel. Every function instance opens its own pool, so a large pool
 * multiplies quickly and can exhaust Supabase's connection limit.
 */
export const SERVERLESS_POOL_MAX = 3;
const POOL_MAX_LIMIT = 100;

/** Pool size from `DB_POOL_MAX`, else a host-appropriate default (`VERCEL` is set by Vercel). */
export function resolvePoolMax(env: Record<string, string | undefined>): number {
  const fallback = env['VERCEL'] ? SERVERLESS_POOL_MAX : SERVER_POOL_MAX;
  const raw = env['DB_POOL_MAX']?.trim();
  if (!raw || !/^\d+$/.test(raw)) return fallback;
  const value = Number(raw);
  return value >= 1 && value <= POOL_MAX_LIMIT ? value : fallback;
}
