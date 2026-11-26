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
