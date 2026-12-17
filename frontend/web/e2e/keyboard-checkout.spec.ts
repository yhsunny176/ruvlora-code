/**
 * PR-15: a guest places a COD order with the keyboard alone (Tab, typing, Enter, Space, arrows):
 * PDP → cart → checkout → confirm dialog → success. The admin then cancels it to restock.
 * Same stack and env as `prod-journey.spec.ts` (recipe in docs/production-readiness/baseline.md).
 */
import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN_URL,
  HAS_ADMIN,
  changeStatus,
  orderStatus,
  randomBdPhone,
  routeApiOverride,
  signInAdmin,
  stubTurnstile,
} from './helpers';

const PRODUCT_SLUG = process.env.E2E_PRODUCT_SLUG ?? 'lattafa-khamrah-qahwa-edp-for-men-and-women';

/** Press Tab until the focused element matches `selector` (and has `text`); fails if never reached. */
async function tabTo(page: Page, selector: string, text = '', max = 80): Promise<void> {
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const hit = await page.evaluate(
      ([sel, txt]) => {
        const el = document.activeElement as HTMLElement | null;
        return Boolean(el?.matches(sel) && el.innerText.includes(txt));
      },
      [selector, text] as const,
    );
    if (hit) return;
  }
  throw new Error(`Tab never reached ${selector} ${text}`);
}

test.describe.serial('keyboard-only checkout', () => {
  let orderNumber = '';

  test('a guest orders with the keyboard alone', async ({ page }) => {
    await stubTurnstile(page);
    await routeApiOverride(page);

    await page.goto(`/product/${PRODUCT_SLUG}`);
    await tabTo(page, '[data-pdp-add-to-cart="true"]');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-cart-drawer] [data-cart-item-row]')).toHaveCount(1);
    await page.keyboard.press('Escape');

    await page.goto('/cart');
    await tabTo(page, '[data-cart-page-checkout="true"]');
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/checkout/);

    await tabTo(page, '#checkout-name');
    await page.keyboard.type('Keyboard Customer');
    await tabTo(page, '#checkout-phone');
    await page.keyboard.type(randomBdPhone());

    await tabTo(page, '#checkout-district');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('combobox', { name: 'Filter District' })).toBeFocused();
    await page.keyboard.type('Dhaka');
    await page.keyboard.press('Enter');
    await expect(page.locator('#checkout-district')).toContainText('Dhaka');

    await tabTo(page, '#checkout-thana');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('combobox', { name: /^Filter Thana/ })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('#checkout-thana')).not.toContainText(/select/i);

    await tabTo(page, '#checkout-address');
    await page.keyboard.type('House 1, Road 2, keyboard E2E address');

    await tabTo(page, 'button[type="submit"]', 'CONFIRM ORDER');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // Focus starts inside the dialog; Tab must reach the place-order button without leaving it.
    await tabTo(page, '[role="dialog"] button', 'Confirm & Place Order', 10);
    await page.keyboard.press('Enter');

    await page.waitForURL(/\/order-success\/RL-[\w-]+/);
    orderNumber = decodeURIComponent(page.url().split('/order-success/')[1]!.split(/[?#]/)[0]!);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('the admin cancels it to restock', async ({ page }) => {
    test.skip(!HAS_ADMIN, 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (db:seed:test-admin)');
    expect(orderNumber, 'the storefront step must pass first').not.toBe('');

    await signInAdmin(page);
    await page.goto(`${ADMIN_URL}/orders?q=${encodeURIComponent(orderNumber)}`);
    await page.getByRole('link', { name: orderNumber, exact: true }).first().click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
    const orderId = page.url().split('/orders/')[1]!;
    await changeStatus(page, /^cancelled$/i, 'Keyboard E2E test order');
    await expect.poll(() => orderStatus(page.request, orderId)).toBe('cancelled');
  });
});
