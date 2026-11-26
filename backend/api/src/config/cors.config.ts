const SCOPED_VERCEL_PREVIEW_PATTERN = /^https:\/\/([a-z0-9-]+)-\*\.vercel\.app$/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeOriginEntry(rawEntry: string): string | null {
  const trimmed = rawEntry.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '*') {
    return null;
  }

  if (SCOPED_VERCEL_PREVIEW_PATTERN.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.includes('*')) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.origin !== trimmed) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function parseCorsPreviewOrigins(rawOrigins: string | undefined): string[] {
  if (!rawOrigins) {
    return [];
  }

  const normalized = rawOrigins
    .split(',')
    .map((entry) => normalizeOriginEntry(entry))
    .filter((entry): entry is string => entry !== null);

  return Array.from(new Set(normalized));
}

export function parseAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const candidates = [
    env.STOREFRONT_URL || 'http://localhost:3000',
    env.ADMIN_URL || 'http://localhost:3001',
    ...(env.CORS_PREVIEW_ORIGINS ? env.CORS_PREVIEW_ORIGINS.split(',') : []),
  ];

  const normalized = candidates
    .map((entry) => normalizeOriginEntry(entry))
    .filter((entry): entry is string => entry !== null);

  return Array.from(new Set(normalized));
}

export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: string[],
  nodeEnv: string = process.env.NODE_ENV || 'development',
): boolean {
  if (!origin || nodeEnv !== 'production') {
    return true;
  }

  const normalizedOrigin = origin.replace(/\/+$/, '');

  return allowedOrigins.some((allowed) => {
    const scopedMatch = SCOPED_VERCEL_PREVIEW_PATTERN.exec(allowed);
    if (scopedMatch?.[1]) {
      const pattern = new RegExp(
        `^https://${escapeRegExp(scopedMatch[1])}-[a-z0-9-]+\\.vercel\\.app$`,
      );
      return pattern.test(normalizedOrigin);
    }

    return allowed === normalizedOrigin;
  });
}
