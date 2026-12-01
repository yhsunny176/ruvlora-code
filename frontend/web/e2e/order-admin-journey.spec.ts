/**
 * O-16: storefront COD order -> admin list -> confirm -> invoice -> manual order -> cancel restores stock.
 *
 * Runs against the local stack and the dev DB (it creates real orders; the last one ends cancelled):
 *   - web on E2E_WEB_URL (default http://localhost:3000), admin on E2E_ADMIN_URL (default :3001),
 *     API on :4000 behind both apps' /api/v1 proxy.
 *   - The API must accept Cloudflare's dummy Turnstile token: start it with the public test secret
 *     CLOUDFLARE_TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA. The browser's Turnstile
 *     script is stubbed below, so the real widget never loads.
 *   - Admin steps need E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD. `pnpm --filter @ruvlora/api
 *     db:seed:test-admin` creates that admin (manager, two-factor off); playwright.config.ts reads
 *     the E2E_* values from backend/api/.env. For an admin with two-factor on, also set
 *     E2E_ADMIN_TOTP_SECRET (Base32). Without credentials only the storefront step runs.
 *   - Optional E2E_API_URL: an API started with the Turnstile test secret, for when the dev API uses
 *     a real one. The storefront's /api/v1 calls are then sent there instead of through the web
 *     proxy, and the admin signs in there (override with E2E_AUTH_API_URL). Session cookies are per
 *     host, not per port, so they also work on the admin app.
 *   - E2E_PRODUCT_SLUG (default lattafa-khamrah-qahwa-edp-for-men-and-women) must be published with 2+ units of a variant in stock (rayhaan-lion has only 1).
 * Run: pnpm --filter @ruvlora/web exec playwright test
 */
import { createHmac } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const ADMIN_URL = process.env.E2E_ADMIN_URL ?? 'http://localhost:3001';
const PRODUCT_SLUG = process.env.E2E_PRODUCT_SLUG ?? 'lattafa-khamrah-qahwa-edp-for-men-and-women';
const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? '',
  password: process.env.E2E_ADMIN_PASSWORD ?? '',
  totpSecret: process.env.E2E_ADMIN_TOTP_SECRET ?? '',
};
const HAS_ADMIN = Boolean(ADMIN.email && ADMIN.password);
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
async function routeApiOverride(page: Page): Promise<void> {
  if (!API_OVERRIDE) return;
  await page.route(/\/api\/v1\//, async (route) => {
    const url = new URL(route.request().url());
    const target = `${API_OVERRIDE}${url.pathname.replace(/^\/api\/v1/, '')}${url.search}`;
    await route.fulfill({ response: await route.fetch({ url: target }) });
  });
}

async function stubTurnstile(page: Page): Promise<void> {
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: TURNSTILE_STUB }),
  );
}

/** A fresh valid BD mobile number, so duplicate-order checks never match an earlier run. */
function randomBdPhone(): string {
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
async function signInAdmin(page: Page): Promise<void> {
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

interface AdminVariant {
  variantId: string;
  sku: string;
  stock: number;
}

async function adminGet<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(`${ADMIN_URL}/api/v1${path}`);
  expect(res.ok(), `GET ${path}: ${res.status()}`).toBe(true);
  return (await res.json()) as T;
}

async function variantStock(request: APIRequestContext, variantId: string): Promise<number> {
  const { items } = await adminGet<{ items: AdminVariant[] }>(
    request,
    `/admin/orders/lookup/variants?ids=${variantId}`,
  );
  return items[0]!.stock;
}

async function orderStatus(request: APIRequestContext, orderId: string): Promise<string> {
  return (await adminGet<{ status: string }>(request, `/admin/orders/${orderId}`)).status;
}

/** Status dialog on the order detail page; `reason` fills the (required for cancel) note. */
async function changeStatus(page: Page, label: RegExp, reason?: string): Promise<void> {
  await page.getByRole('button', { name: 'Change status' }).click();
  await page.getByRole('radio', { name: label }).check();
  if (reason) await page.getByLabel(/reason|note for the history/i).fill(reason);
  await page.getByRole('button', { name: /^Mark as / }).click();
}

test.describe.serial('order journey: storefront to admin', () => {
  let orderNumber = '';

  test('storefront: a guest places a COD order', async ({ page }) => {
    await stubTurnstile(page);
    await routeApiOverride(page);
    // Regression: the page's own zones requests fail, so the form keeps its placeholder zones;
    // placing the order must fetch the live zone itself instead of posting a placeholder id.
    let zonesReachable = false;
    let blockedZoneRequests = 0;
    await page.route(/\/settings\/delivery-zones/, async (route) => {
      if (zonesReachable) return route.fallback();
      blockedZoneRequests += 1;
      return route.abort();
    });
    await page.goto(`/checkout?buyNow=${encodeURIComponent(PRODUCT_SLUG)}`);
    await expect.poll(() => blockedZoneRequests).toBeGreaterThan(0);

    await page.locator('#checkout-name').fill('E2E Customer');
    await page.locator('#checkout-phone').fill(randomBdPhone());

    await page.locator('#checkout-district').click();
    await page.getByLabel('Filter District').fill('Dhaka');
    await page.getByRole('option', { name: 'Dhaka', exact: true }).click();
    await page.locator('#checkout-thana').click();
    await page
      .getByRole('listbox', { name: 'Thana / Upazila' })
      .getByRole('option')
      .first()
      .click();
    await page.locator('#checkout-address').fill('House 1, Road 2, E2E test address');

    await page.getByRole('button', { name: /confirm order/i }).click();
    zonesReachable = true;
    await page.getByRole('button', { name: 'Confirm & Place Order' }).click();

    await page.waitForURL(/\/order-success\/RL-[\w-]+/);
    orderNumber = decodeURIComponent(page.url().split('/order-success/')[1]!.split(/[?#]/)[0]!);
    expect(orderNumber).toMatch(/^RL-\d{8}-[A-Z0-9]+$/);
  });

  test('admin: confirm it, print the invoice, take a manual order and cancel it', async ({
    page,
  }) => {
    test.skip(!HAS_ADMIN, 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (db:seed:test-admin)');
    expect(orderNumber, 'the storefront step must pass first').not.toBe('');
    await signInAdmin(page);

    const orderId = await test.step('the web order is in All Orders', async () => {
      await page.goto(`${ADMIN_URL}/orders?q=${encodeURIComponent(orderNumber)}`);
      await page.getByRole('link', { name: orderNumber, exact: true }).first().click();
      await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
      return page.url().split('/orders/')[1]!;
    });

    await test.step('confirm it from the detail page', async () => {
      expect(await orderStatus(page.request, orderId)).toBe('pending');
      await changeStatus(page, /^confirmed$/i);
      await expect.poll(() => orderStatus(page.request, orderId)).toBe('confirmed');
    });

    await test.step('the invoice renders', async () => {
      await page.goto(`${ADMIN_URL}/orders/${orderId}/invoice`);
      await expect(page.getByText(orderNumber).first()).toBeVisible();
    });

    const variant = await test.step('pick an in-stock variant of the product', async () => {
      const { items } = await adminGet<{ items: AdminVariant[] }>(
        page.request,
        `/admin/orders/lookup/variants?q=${encodeURIComponent(PRODUCT_SLUG.split('-')[0]!)}`,
      );
      const found = items.find((item) => item.stock > 1);
      expect(found, `no variant with stock > 1 for "${PRODUCT_SLUG}"`).toBeTruthy();
      return found!;
    });
    const stockBefore = await variantStock(page.request, variant.variantId);

    const manualOrderId = await test.step('place a manual order', async () => {
      await page.goto(`${ADMIN_URL}/orders/new`);
      await page.locator('#manual-phone').fill(randomBdPhone());
      await page.locator('#manual-name').fill('E2E Manual Customer');
      await page.locator('#manual-district').selectOption('Dhaka');
      await page.locator('#manual-city').fill('Dhanmondi');
      await page.locator('#manual-address').fill('House 3, Road 4, E2E test address');
      await page.getByLabel('Search products by name, brand or SKU').fill(variant.sku);
      await page
        .getByRole('listbox', { name: 'Matching products' })
        .getByRole('option', { name: new RegExp(variant.sku) })
        .click();
      // Desktop: "Place confirmed order"; the mobile bar's "Place order" is hidden at this size.
      await page
        .getByRole('button', { name: /^Place (confirmed )?order$/ })
        .filter({ visible: true })
        .first()
        .click();
      await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
      return page.url().split('/orders/')[1]!;
    });

    await test.step('the manual order reserved one unit', async () => {
      expect(await orderStatus(page.request, manualOrderId)).toBe('confirmed');
      expect(await variantStock(page.request, variant.variantId)).toBe(stockBefore - 1);
    });

    await test.step('cancelling it puts the unit back', async () => {
      await changeStatus(page, /^cancelled$/i, 'E2E: customer changed their mind');
      await expect.poll(() => orderStatus(page.request, manualOrderId)).toBe('cancelled');
      expect(await variantStock(page.request, variant.variantId)).toBe(stockBefore);
    });
  });
});
