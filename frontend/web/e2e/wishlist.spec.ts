/**
 * R6.2b wishlist: a guest saves a fragrance from the shop, sees it on /wishlist after a reload,
 * moves it to the bag; a guest list joins the account on sign-in and is forgotten on sign-out.
 * Needs a running API (`E2E_API_URL` optional) and, for the sign-in test, E2E_CUSTOMER_*.
 */
import { expect, test, type Page } from '@playwright/test';
import { routeApiOverride, stubTurnstile } from './helpers';

const CUSTOMER = {
  email: process.env.E2E_CUSTOMER_EMAIL ?? '',
  password: process.env.E2E_CUSTOMER_PASSWORD ?? '',
};

/** Saves the first in-stock shop card and returns its product name. */
async function saveFirstShopProduct(page: Page): Promise<string> {
  await page.goto('/shop');
  const heart = page.getByRole('button', { name: /^Add .+ to favourites$/ }).first();
  const label = (await heart.getAttribute('aria-label'))!;
  const name = label.replace(/^Add /, '').replace(/ to favourites$/, '');
  await heart.click();
  await expect(
    page.getByRole('button', { name: `Remove ${name} from favourites` }).first(),
  ).toHaveAttribute('aria-pressed', 'true');
  return name;
}

const wishlistLink = (page: Page) => page.locator('[data-header-wishlist]').first();

test.beforeEach(async ({ page }) => {
  await stubTurnstile(page);
  await routeApiOverride(page);
});

// Pages refetch in the background; drop routes still in flight so they don't fail the next test.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('a guest saves a fragrance, finds it after a reload and moves it to the bag', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  const name = await saveFirstShopProduct(page);
  await expect(wishlistLink(page)).toHaveAttribute('aria-label', 'Wishlist, 1 saved');

  await wishlistLink(page).click();
  await page.waitForURL(/\/wishlist$/);
  const card = page.locator('[data-wishlist-card]');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(name);
  await expect(page.locator('[data-wishlist-guest-note]')).toBeVisible();

  await page.reload();
  await expect(page.locator('[data-wishlist-card]')).toHaveCount(1);

  await page.getByRole('button', { name: `Add ${name} to cart` }).click();
  await expect(page.locator('[data-wishlist-empty-state]')).toBeVisible();
  await expect(wishlistLink(page)).toHaveAttribute('aria-label', 'Wishlist');
  await expect(page.locator('[data-cart-drawer] [data-cart-item-row]')).toHaveCount(1);

  expect(errors).toEqual([]);
});

test('a guest list joins the account on sign-in and is forgotten on sign-out', async ({ page }) => {
  test.skip(!CUSTOMER.email || !CUSTOMER.password, 'set E2E_CUSTOMER_* (db:seed:test-customer)');
  const name = await saveFirstShopProduct(page);

  await page.goto('/login?next=/wishlist');
  await page.locator('#login-identifier').fill(CUSTOMER.email);
  await page.locator('#login-password').fill(CUSTOMER.password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL((url) => url.pathname === '/wishlist');

  await expect(page.locator('[data-wishlist-card]').filter({ hasText: name })).toHaveCount(1);
  await expect(page.locator('[data-wishlist-guest-note]')).toHaveCount(0);
  const saved = await page.request.get('/api/v1/account/wishlist');
  const { productIds } = (await saved.json()) as { productIds: string[] };
  expect(productIds.length).toBeGreaterThan(0);

  // Remove it again on the account (heart on the wishlist card) so the run leaves no trace.
  await page.getByRole('button', { name: `Remove ${name} from favourites` }).click();
  await expect
    .poll(
      async () =>
        (
          (await (await page.request.get('/api/v1/account/wishlist')).json()) as {
            productIds: string[];
          }
        ).productIds.length,
    )
    .toBe(productIds.length - 1);

  await page.getByRole('button', { name: 'Customer account' }).click();
  await page.getByRole('button', { name: /^sign out$/i }).click();
  await expect(wishlistLink(page)).toHaveAttribute('aria-label', 'Wishlist');
});
