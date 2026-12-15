/** Shared E2E helpers: Turnstile stub, API override, admin sign-in and admin API reads. */
import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const ADMIN_URL = process.env.E2E_ADMIN_URL ?? 'http://localhost:3001';
export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? '',
  password: process.env.E2E_ADMIN_PASSWORD ?? '',
  totpSecret: process.env.E2E_ADMIN_TOTP_SECRET ?? '',
};
export const HAS_ADMIN = Boolean(ADMIN.email && ADMIN.password);
const API_OVERRIDE = (process.env.E2E_API_URL ?? '').replace(/\/+$/, '');
const AUTH_API_URL = (
  process.env.E2E_AUTH_API_URL ||
  API_OVERRIDE ||
  `${ADMIN_URL}/api/v1`
).replace(/\/+$/, '');

/** Cloudflare's documented dummy token; only test secret keys accept it. */
const DUMMY_TURNSTILE_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const TURNSTILE_STUB = `window.turnstile = {
  render: function (el, o) { setTimeout(function () { o.callback && o.callback(${JSON.stringify(
    DUMMY_TURNSTILE_TOKEN,
  )}); }, 0); return 'e2e'; },
  reset: function () {}, remove: function () {}
};`;

/** With E2E_API_URL set, send the page's /api/v1 calls to that API instead of the app's proxy. */
export async function routeApiOverride(page: Page): Promise<void> {
  if (!API_OVERRIDE) return;
  await page.route(/\/api\/v1\//, async (route) => {
    const url = new URL(route.request().url());
    const target = `${API_OVERRIDE}${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`;
    await route.fulfill({ response: await route.fetch({ url: target }) });
  });
}

export async function stubTurnstile(page: Page): Promise<void> {
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: TURNSTILE_STUB }),
  );
}

/** A fresh valid BD mobile number, so duplicate-order checks never match an earlier run. */
export function randomBdPhone(): string {
  return `017${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
}

function decodeBase32(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of input.toUpperCase().replace(/[\s=-]/g, '')) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error('E2E_ADMIN_TOTP_SECRET is not Base32');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits), the same parameters as the API's totp.util. */
function totp(secret: string, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const digest = createHmac('sha1', decodeBase32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const code = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, '0');
}

/** Password (+ TOTP when the admin has two-factor on); the cookies land in the page's context. */
export async function signInAdmin(page: Page): Promise<void> {
  const headers = { Origin: ADMIN_URL };
  const login = await page.request.post(`${AUTH_API_URL}/admin/auth/login`, {
    headers,
    data: {
      email: ADMIN.email,
      password: ADMIN.password,
      turnstileToken: DUMMY_TURNSTILE_TOKEN,
    },
  });
  expect(login.ok(), `admin login: ${login.status()} ${await login.text()}`).toBe(true);
  const loginBody = (await login.json()) as { mfaRequired?: boolean; enrollmentRequired?: boolean };
  if (loginBody.mfaRequired === false) return; // two-factor off: signed in already

  expect(ADMIN.totpSecret, 'this admin has two-factor on: set E2E_ADMIN_TOTP_SECRET').not.toBe('');
  expect(loginBody.enrollmentRequired, 'the E2E admin must have MFA enrolled').not.toBe(true);
  const verify = await page.request.post(`${AUTH_API_URL}/admin/auth/mfa/verify`, {
    headers,
    data: { code: totp(ADMIN.totpSecret) },
  });
  expect(verify.ok(), `admin MFA: ${verify.status()} ${await verify.text()}`).toBe(true);
}

export interface AdminVariant {
  variantId: string;
  sku: string;
  stock: number;
  /** Selling price (after the product's own discount) and the normal price. */
  unitPrice: number;
  originalUnitPrice: number;
}

export async function adminGet<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${ADMIN_URL}/api/v1${path}`);
  expect(res.ok(), `GET ${path}: ${res.status()}`).toBe(true);
  return (await res.json()) as T;
}

export async function variantStock(request: APIRequestContext, variantId: string): Promise<number> {
  const { items } = await adminGet<{ items: AdminVariant[] }>(
    request,
    `/admin/orders/lookup/variants?ids=${variantId}`,
  );
  return items[0]!.stock;
}

export async function orderStatus(request: APIRequestContext, orderId: string): Promise<string> {
  return (await adminGet<{ status: string }>(request, `/admin/orders/${orderId}`)).status;
}

/** Status dialog on the order detail page; `reason` fills the (required for cancel) note. */
export async function changeStatus(page: Page, label: RegExp, reason?: string): Promise<void> {
  await page.getByRole('button', { name: 'Change status' }).click();
  await page.getByRole('radio', { name: label }).check();
  if (reason) await page.getByLabel(/reason|note for the history/i).fill(reason);
  await page.getByRole('button', { name: /^Mark as / }).click();
}

/** Guest name, a fresh phone and a Dhaka address on /checkout. */
export async function fillGuestDetails(page: Page): Promise<void> {
  await page.locator('#checkout-name').fill('E2E Customer');
  await page.locator('#checkout-phone').fill(randomBdPhone());
  await page.locator('#checkout-district').click();
  await page.getByLabel('Filter District').fill('Dhaka');
  await page.getByRole('option', { name: 'Dhaka', exact: true }).click();
  await page.locator('#checkout-thana').click();
  await page.getByRole('listbox', { name: 'Thana / Upazila' }).getByRole('option').first().click();
  await page.locator('#checkout-address').fill('House 1, Road 2, E2E test address');
}
