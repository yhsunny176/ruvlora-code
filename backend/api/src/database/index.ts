import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { resolvePoolMax } from './pool-config';
import * as dotenv from 'dotenv';
import { resolve } from 'node:path';

dotenv.config({
  path: [resolve(__dirname, '../../.env'), resolve(__dirname, '../../../../.env')],
});

const connectionString =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/ruvlora_db';

export const pool = new Pool({
  connectionString,
  max: resolvePoolMax(process.env),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export const db = drizzle(pool, { schema });

export type Database = typeof db;
export { schema };
