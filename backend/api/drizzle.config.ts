import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';
import { resolve } from 'node:path';

dotenv.config({ path: [resolve(__dirname, '.env'), resolve(__dirname, '../../.env')] });

export default defineConfig({
  schema: './src/database/schema/index.ts',
  out: './src/database/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    // Migrations need a session connection; the API's DATABASE_URL may be a transaction pooler.
    url:
      process.env.MIGRATION_DATABASE_URL ||
      process.env.DATABASE_URL ||
      'postgresql://postgres:postgres@localhost:5432/ruvlora_db',
  },
  strict: true,
  verbose: true,
});
