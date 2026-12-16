/**
 * PR-13: the full journey on production builds, with zero console errors and zero failed requests
 * on every storefront page: a signed-in customer browses, adds to the cart and places a COD order;
 * the admin confirms it; the customer sees "Confirmed" in My Orders. Then the 404 page and a
 * no-horizontal-overflow pass at 320/640/768/1024/1280/1440.
 *
 * Same stack and env as `order-admin-journey.spec.ts` (recipe in docs/production-readiness/baseline.md),
 * plus E2E_CUSTOMER_EMAIL / E2E_CUSTOMER_PASSWORD from `pnpm --filter @ruvlora/api db:seed:test-customer`.
 */
import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN_URL,
  HAS_ADMIN,
  changeStatus,
  fillGuestDetails,
  orderStatus,
  routeApiOverride,
  signInAdmin,
  stubTurnstile,
} from './helpers';

const CUSTOMER = {
  email: process.env.E2E_CUSTOMER_EMAIL ?? '',
  password: process.env.E2E_CUSTOMER_PASSWORD ?? '',
};
const PRODUCT_SLUG = process.env.E2E_PRODUCT_SLUG ?? 'lattafa-khamrah-qahwa-edp-for-men-and-women';
const WIDTHS = [320, 640, 768, 1024, 1280, 1440];

/** Every console error/warning, uncaught error, failed request and 4xx/5xx response on the page. */
function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning')
      problems.push(`console ${msg.type()} on ${page.url()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`page error on ${page.url()}: ${err.message}`));
  page.on('requestfailed', (req) => {
    // Next aborts prefetches and RSC fetches when a navigation starts: not a failure.
    if (req.failure()?.errorText === 'net::ERR_ABORTED') return;
    problems.push(`request failed: ${req.method()} ${req.url()} (${req.failure()?.errorText})`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400)
      problems.push(`HTTP ${res.status()}: ${res.request().method()} ${res.url()}`);
  });
  return problems;
}

async function signInCustomer(page: Page): Promise<void> {
  await page.goto('/login');
  await page.locator('#login-identifier').fill(CUSTOMER.email);
  await page.locator('#login-password').fill(CUSTOMER.password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

test.describe.serial('production journey: customer to admin and back', () => {
  test.skip(!CUSTOMER.email || !CUSTOMER.password, 'set E2E_CUSTOMER_* (db:seed:test-customer)');
  let orderNumber = '';

  test('a signed-in customer browses, adds to the cart and places a COD order', async ({
    page,
  }) => {
    const problems = watchProblems(page);
    await stubTurnstile(page);
    await routeApiOverride(page);
    await signInCustomer(page);

    await page.goto('/');
    await page.goto('/shop');
    await page.locator(`a[href="/product/${PRODUCT_SLUG}"]`).first().click();
    await page.waitForURL(new RegExp(`/product/${PRODUCT_SLUG}$`));
    await page.getByRole('button', { name: /Add to Cart/ }).click();
    await expect(page.locator('[data-cart-drawer] [data-cart-item-row]')).toHaveCount(1);

    await page.goto('/cart');
    await page.getByRole('link', { name: /Proceed to Checkout/i }).click();
    await page.waitForURL(/\/checkout/);
    await fillGuestDetails(page);
    await page.getByRole('button', { name: /confirm order/i }).click();
    await page.getByRole('button', { name: 'Confirm & Place Order' }).click();
    await page.waitForURL(/\/order-success\/RL-[\w-]+/);
    orderNumber = decodeURIComponent(page.url().split('/order-success/')[1]!.split(/[?#]/)[0]!);
    await expect(page.getByText(orderNumber).first()).toBeVisible();

    expect(problems).toEqual([]);
    await page.unrouteAll({ behavior: 'ignoreErrors' }); // the order-success beacon may be in flight
  });

  test('the admin confirms it and the customer sees the new status', async ({ page }) => {
    test.skip(!HAS_ADMIN, 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (db:seed:test-admin)');
    expect(orderNumber, 'the storefront step must pass first').not.toBe('');

    await signInAdmin(page);
    await page.goto(`${ADMIN_URL}/orders?q=${encodeURIComponent(orderNumber)}`);
    await page.getByRole('link', { name: orderNumber, exact: true }).first().click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
    const orderId = page.url().split('/orders/')[1]!;
    await changeStatus(page, /^confirmed$/i);
    await expect.poll(() => orderStatus(page.request, orderId)).toBe('confirmed');

    const problems = watchProblems(page);
    await stubTurnstile(page);
    await routeApiOverride(page);
    await signInCustomer(page);
    await page.goto('/account/orders');
    const row = page.locator('li, tr, article').filter({ hasText: orderNumber }).first();
    await expect(row).toContainText('Confirmed');
    await page.goto(`/account/orders/${encodeURIComponent(orderNumber)}`);
    await expect(
      page.getByText('Confirmed', { exact: true }).filter({ visible: true }).first(),
    ).toBeVisible();
    expect(problems).toEqual([]);

    // Clean up: cancelling returns the reserved unit.
    await page.goto(`${ADMIN_URL}/orders/${orderId}`);
    await changeStatus(page, /^cancelled$/i, 'E2E: production journey cleanup');
    await expect.poll(() => orderStatus(page.request, orderId)).toBe('cancelled');
    await page.unrouteAll({ behavior: 'ignoreErrors' }); // the admin page may still be refetching
  });
});

test('an unknown page renders the 404 page with a 404 status', async ({ page }) => {
  const res = await page.goto('/this-page-does-not-exist-e2e');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('no page scrolls sideways or logs a problem at any breakpoint (guest)', async ({ page }) => {
  const problems = watchProblems(page);
  await stubTurnstile(page);
  await routeApiOverride(page);
  const paths = ['/', '/shop', `/product/${PRODUCT_SLUG}`, '/cart', '/login', '/register'];
  const overflows: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (extra > 0) overflows.push(`${path} at ${width}px: ${extra}px too wide`);
    }
  }
  expect(overflows).toEqual([]);
  expect(problems).toEqual([]);
});
