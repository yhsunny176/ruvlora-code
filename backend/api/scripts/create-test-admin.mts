/**
 * Creates (or resets) the dummy admin used for local testing and the Playwright E2E run.
 *
 *   pnpm --filter @ruvlora/api db:seed:test-admin
 *
 * Reads E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD from backend/api/.env (or the shell). The admin is a
 * `manager` with two-factor OFF, so it signs in with the password only. Re-running resets its
 * password, role and two-factor setting. Refuses to run against production.
 */
import { randomBytes, scrypt } from 'node:crypto';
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
  console.error(`create-test-admin: ${message}`);
  process.exit(1);
}

if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
  fail('refusing to create a test admin in production.');
}

const email = (process.env.E2E_ADMIN_EMAIL ?? '').trim().toLowerCase();
const password = process.env.E2E_ADMIN_PASSWORD ?? '';
const fullName = process.env.E2E_ADMIN_NAME?.trim() || 'E2E Test Manager';
const databaseUrl = process.env.DATABASE_URL ?? '';

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('set E2E_ADMIN_EMAIL to a valid email.');
if (password.length < 12) fail('set E2E_ADMIN_PASSWORD (at least 12 characters).');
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
  const owner = await client.query<{ id: string }>(
    `select id from admin_users where email = $1 and role = 'owner'`,
    [email],
  );
  if (owner.rowCount) fail(`${email} is an owner account; pick another E2E_ADMIN_EMAIL.`);

  const result = await client.query<{ id: string; created: boolean }>(
    `insert into admin_users (email, password_hash, full_name, role, mfa_enabled, is_active)
     values ($1, $2, $3, 'manager', false, true)
     on conflict (email) do update set
       password_hash = excluded.password_hash,
       full_name = excluded.full_name,
       role = 'manager',
       mfa_enabled = false,
       totp_secret_encrypted = null,
       mfa_enrolled_at = null,
       is_active = true,
       is_locked = false,
       locked_until = null,
       updated_at = now()
     returning id, (xmax = 0) as created`,
    [email, await hashPassword(password), fullName],
  );
  const row = result.rows[0]!;
  console.log(
    `create-test-admin: ${row.created ? 'created' : 'reset'} ${email} (manager, two-factor off, id ${row.id}).`,
  );
} finally {
  await client.end();
}
