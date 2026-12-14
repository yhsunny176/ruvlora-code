/**
 * Live permission check against a running API (P14/P15). Creates a throwaway staff admin, checks that
 * each sample route answers 200/403 to match their permissions, then gives that one person
 * exceptions (deny some defaults, allow customers.view and products.costPrice) and checks again. Everything is undone in
 * `finally`: the person's exception entry is removed (other roles/people are never touched), the
 * settings row is deleted again if this script created it, and the admin is deleted.
 *
 * It writes to DATABASE_URL. Dev and prod share one database today, so it refuses to run without
 * --i-know-this-touches-the-shared-db.
 *
 *   # terminal 1 (backend/api): API with the Turnstile test secret
 *   DB_POOL_MAX=4 PORT=4100 CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA pnpm exec nest start
 *   # terminal 2 (backend/api)
 *   node scripts/live-permissions-check.mts --i-know-this-touches-the-shared-db
 */
import { randomBytes, scrypt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { defaultPermissions } from '@ruvlora/shared';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
for (const file of [resolve(here, '../.env'), resolve(here, '../../../.env')]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const API = (process.env.LIVE_CHECK_API_URL ?? 'http://localhost:4100').replace(/\/$/, '');
const SETTING_KEY = 'admin_role_permissions';
const CACHE_WAIT_MS = 31_000; // PermissionsService caches the settings row for 30 s.

function fail(message: string): never {
  console.error(`live-permissions-check: ${message}`);
  process.exit(1);
}
if (!process.argv.includes('--i-know-this-touches-the-shared-db')) {
  fail(
    'writes a temporary admin and settings entry. Re-run with --i-know-this-touches-the-shared-db.',
  );
}
if (!process.env.DATABASE_URL) fail('DATABASE_URL is not set.');

/** Same format as AuthSecurityService.hashPassword. */
async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await promisify(scrypt)(plain, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

// Read-only sample routes, one per key. `null` key = owner-only, always 403 for staff.
const ROUTES: Array<{ key: string | null; path: string }> = [
  { key: 'dashboard.view', path: '/admin/dashboard/summary?range=today' },
  { key: 'orders.view', path: '/admin/orders' },
  { key: 'products.view', path: '/admin/products' },
  { key: 'inventory.view', path: '/admin/inventory' },
  { key: 'customers.view', path: '/admin/customers' },
  { key: 'coupons.view', path: '/admin/coupons' },
  { key: 'reports.view', path: '/admin/reports/sales?from=2026-12-01&to=2026-12-07' },
  { key: 'media.view', path: '/admin/media' },
  { key: 'settings.view', path: '/settings/admin' },
  { key: 'redirects.view', path: '/settings/admin/redirects' },
  { key: null, path: '/admin/users' },
  { key: null, path: '/admin/permissions' },
];

const failures: string[] = [];
const check = (ok: boolean, label: string) => {
  console.info(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) failures.push(label);
};

async function api(path: string, cookie: string, init: RequestInit = {}) {
  return fetch(`${API}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', cookie, ...(init.headers ?? {}) },
  });
}

async function me(cookie: string): Promise<string[]> {
  const res = await api('/admin/auth/me', cookie);
  if (!res.ok) fail(`/admin/auth/me returned ${res.status}`);
  const body = (await res.json()) as { admin?: { permissions?: string[] } };
  return body.admin?.permissions ?? [];
}

async function checkRound(label: string, cookie: string) {
  const perms = await me(cookie);
  console.info(`\n== ${label}: ${perms.length} keys`);
  for (const r of ROUTES) {
    const expected = r.key && perms.includes(r.key) ? 200 : 403;
    const status = (await api(r.path, cookie)).status;
    check(
      status === expected,
      `${r.path} -> ${status} (want ${expected}, key ${r.key ?? 'owner'})`,
    );
  }
  // Write route with an empty body: the guard answers before validation, so nothing is written.
  if (!perms.includes('products.edit')) {
    const status = (await api('/admin/products', cookie, { method: 'POST', body: '{}' })).status;
    check(status === 403, `POST /admin/products without products.edit -> ${status} (want 403)`);
  }
  const products = await (await api('/admin/products', cookie)).text();
  if (perms.includes('products.view') && !perms.includes('products.costPrice')) {
    check(!/purchasePrice/i.test(products), 'purchase prices stripped without products.costPrice');
  }
  // The list item always carries the field (null when unset) for holders, so this needs one product.
  if (perms.includes('products.costPrice')) {
    check(/"purchasePrice"/.test(products), 'purchase prices shown with products.costPrice');
  }
  return perms;
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const email = `live-perm-check-${randomBytes(4).toString('hex')}@ruvlora.test`;
const password = randomBytes(18).toString('base64url');
let adminId: string | null = null;
let createdRow = false;
let cookie = '';

try {
  const inserted = await client.query<{ id: string }>(
    `insert into admin_users (email, password_hash, full_name, role, mfa_enabled, is_active)
     values ($1, $2, 'Live permission check (temporary)', 'staff', false, true) returning id`,
    [email, await hashPassword(password)],
  );
  adminId = inserted.rows[0]!.id;
  console.info(`created temporary staff admin ${email} (${adminId})`);

  const login = await fetch(`${API}/admin/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, turnstileToken: 'XXXX.DUMMY.TOKEN.XXXX' }),
  });
  if (!login.ok) fail(`login returned ${login.status}: ${await login.text()}`);
  cookie = login.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

  const before = await checkRound('staff role as saved', cookie);

  // Exceptions for this person only: deny two keys they hold, allow customers.view and (P15) the
  // purchase price that Staff lacks by default.
  const deny = ['dashboard.view', 'orders.view'].filter((k) => before.includes(k));
  const allow = ['customers.view', 'products.costPrice'];
  const exception = JSON.stringify({ allow, deny });
  const updated = await client.query(
    `update site_settings set value_json = jsonb_set(value_json, array['people', $1], $2::jsonb, true)
     where key = $3`,
    [adminId, exception, SETTING_KEY],
  );
  if (updated.rowCount === 0) {
    // No saved row means defaults. Insert exactly the defaults plus this person; deleted in finally.
    const value = {
      manager: defaultPermissions('manager'),
      staff: defaultPermissions('staff'),
      people: { [adminId]: JSON.parse(exception) },
    };
    await client.query(`insert into site_settings (key, value_json) values ($1, $2::jsonb)`, [
      SETTING_KEY,
      JSON.stringify(value),
    ]);
    createdRow = true;
  }
  console.info(
    `\nset exception for this person: allow ${allow.join(', ')}, deny ${deny.join(', ')}`,
  );
  console.info(`waiting ${CACHE_WAIT_MS / 1000}s for the API permission cache...`);
  await new Promise((r) => setTimeout(r, CACHE_WAIT_MS));

  const after = await checkRound('with per-person exceptions', cookie);
  for (const k of allow) check(after.includes(k), `allow exception adds ${k}`);
  for (const k of deny) check(!after.includes(k), `deny exception removes ${k}`);
} finally {
  if (cookie)
    await api('/admin/auth/logout', cookie, { method: 'POST', body: '{}' }).catch(() => {});
  if (adminId) {
    await client.query(
      `update site_settings set value_json = value_json #- array['people', $1] where key = $2`,
      [adminId, SETTING_KEY],
    );
    if (createdRow) await client.query(`delete from site_settings where key = $1`, [SETTING_KEY]);
    await client.query(`delete from admin_users where id = $1`, [adminId]);
    console.info(`\ncleaned up: exception entry removed, ${email} deleted`);
  }
  await client.end();
}

if (failures.length) fail(`${failures.length} check(s) failed.`);
console.info('\nlive-permissions-check: all green');
