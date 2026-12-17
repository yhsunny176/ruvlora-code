import { parseCorsPreviewOrigins } from './cors.config';

export interface AppConfig {
  port: number;
  nodeEnv: string;
  storefrontUrl: string;
  adminUrl: string;
  corsPreviewOrigins: string[];
  databaseUrl: string;
}

export const appConfig = (): AppConfig => ({
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  storefrontUrl: process.env.STOREFRONT_URL || 'http://localhost:3000',
  adminUrl: process.env.ADMIN_URL || 'http://localhost:3001',
  corsPreviewOrigins: parseCorsPreviewOrigins(process.env.CORS_PREVIEW_ORIGINS),
  databaseUrl:
    process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/ruvlora_db',
});

/** Meta Conversions API for the server Purchase. Null (off) unless enabled and fully set. */
export function metaCapiConfig(): {
  pixelId: string;
  token: string;
  version: string;
  testCode: string;
} | null {
  const pixelId = process.env.META_PIXEL_ID?.trim();
  const token = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  if (process.env.META_TRACKING_ENABLED !== 'true' || !pixelId || !token) return null;
  return {
    pixelId,
    token,
    version: process.env.META_GRAPH_API_VERSION?.trim() || 'v26.0',
    testCode: process.env.META_TEST_EVENT_CODE?.trim() ?? '',
  };
}

/** F-07: refuse to boot in production with auth secrets that would only fail at the first login. */
export function assertProductionSecrets(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NODE_ENV !== 'production') return;
  if ((env.AUTH_JWT_SECRET ?? '').length < 32) {
    throw new Error('AUTH_JWT_SECRET must be set to at least 32 characters in production');
  }
  const totpKey = env.AUTH_TOTP_ENCRYPTION_KEY;
  if (totpKey && totpKey.length < 32) {
    throw new Error('AUTH_TOTP_ENCRYPTION_KEY must be at least 32 characters when set');
  }
}
