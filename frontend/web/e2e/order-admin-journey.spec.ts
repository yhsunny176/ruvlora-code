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
import { expect, test } from '@playwright/test';
import {
  ADMIN_URL,
  HAS_ADMIN,
  adminGet,
  changeStatus,
  fillGuestDetails,
  orderStatus,
  randomBdPhone,
  routeApiOverride,
  signInAdmin,
  stubTurnstile,
  variantStock,
  type AdminVariant,
} from './helpers';

const PRODUCT_SLUG = process.env.E2E_PRODUCT_SLUG ?? 'lattafa-khamrah-qahwa-edp-for-men-and-women';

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

    await fillGuestDetails(page);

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
