/**
 * Creates (or resets) the dummy storefront customer used by the Playwright E2E run.
 *
 *   pnpm --filter @ruvlora/api db:seed:test-customer
 *
 * Reads E2E_CUSTOMER_EMAIL and E2E_CUSTOMER_PASSWORD from backend/api/.env (or the shell). The
 * account has its email verified and no phone, so it signs in at once and its orders are the ones
 * it places while signed in. Re-running resets the password and unlocks it. Refuses production.
 */
import { randomBytes, randomUUID, scrypt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
for (const file of [resolve(here, '../.env'), resolve(here, '../../../.env')]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

function fail(message: string): never {
  console.error(`create-test-customer: ${message}`);
  process.exit(1);
}

if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
  fail('refusing to create a test customer in production.');
}

const email = (process.env.E2E_CUSTOMER_EMAIL ?? '').trim().toLowerCase();
const password = process.env.E2E_CUSTOMER_PASSWORD ?? '';
const databaseUrl = process.env.DATABASE_URL ?? '';

if (!/^[^\s@]+@[^\s@]+\.test$/.test(email)) fail('set E2E_CUSTOMER_EMAIL to an @….test email.');
if (password.length < 8) fail('set E2E_CUSTOMER_PASSWORD (at least 8 characters).');
if (!databaseUrl) fail('DATABASE_URL is not set.');

/** Same format as AuthSecurityService.hashPassword: scrypt$<salt hex>$<64-byte key hex>. */
async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await promisify(scrypt)(plain, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();
try {
  const result = await client.query<{ id: string; created: boolean }>(
    `insert into customer_profiles (auth_user_id, email, password_hash, full_name, email_verified_at)
     values ($1, $2, $3, 'E2E Customer', now())
     on conflict (email) do update set
       password_hash = excluded.password_hash,
       email_verified_at = coalesce(customer_profiles.email_verified_at, now()),
       is_locked = false,
       locked_until = null,
       updated_at = now()
     returning id, (xmax = 0) as created`,
    [randomUUID(), email, await hashPassword(password)],
  );
  const row = result.rows[0]!;
  console.log(
    `create-test-customer: ${row.created ? 'created' : 'reset'} ${email} (verified, id ${row.id}).`,
  );
} finally {
  await client.end();
}
