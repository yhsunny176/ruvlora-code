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
