/**
 * Gift items: a manual order with a paid line and a free gift of the same variant ->
 * the detail and invoice show "Gift" / "Free" -> cancelling puts both units back.
 * Also checks the gift form and the detail have no sideways scroll from 320 to 1440 px.
 *
 * Same setup as order-admin-journey.spec.ts (admin credentials from backend/api/.env, optional
 * E2E_API_URL, E2E_PRODUCT_SLUG with 2+ units of a variant in stock). Leaves one cancelled order.
 */
import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN_URL,
  HAS_ADMIN,
  adminGet,
  changeStatus,
  orderStatus,
  randomBdPhone,
  routeApiOverride,
  signInAdmin,
  stubTurnstile,
  variantStock,
  type AdminVariant,
} from './helpers';

const PRODUCT_SLUG = process.env.E2E_PRODUCT_SLUG ?? 'lattafa-khamrah-qahwa-edp-for-men-and-women';
const WIDTHS = [320, 640, 768, 1024, 1280, 1440];

async function expectNoSidewaysScroll(page: Page, where: string): Promise<void> {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${where} scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
}

test('admin: a manual order with a free gift, shown as Gift/Free, cancelled restocks both', async ({
  page,
}, testInfo) => {
  test.skip(!HAS_ADMIN, 'needs E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD');
  test.setTimeout(180_000);
  await stubTurnstile(page);
  await routeApiOverride(page);
  await signInAdmin(page);
  await page.setViewportSize({ width: 1440, height: 1000 });

  const { items } = await adminGet<{ items: AdminVariant[] }>(
    page.request,
    `/admin/orders/lookup/variants?q=${encodeURIComponent(PRODUCT_SLUG.split('-')[0]!)}`,
  );
  const variant = items.find((v) => v.stock > 2);
  expect(variant, `no variant with stock > 2 for "${PRODUCT_SLUG}"`).toBeTruthy();
  const stockBefore = await variantStock(page.request, variant!.variantId);

  await page.goto(`${ADMIN_URL}/orders/new`);
  await page.locator('#manual-phone').fill(randomBdPhone());
  await page.locator('#manual-name').fill('E2E Gift Customer');
  await page.locator('#manual-district').selectOption('Dhaka');
  await page.locator('#manual-city').fill('Dhanmondi');
  await page.locator('#manual-address').fill('House 3, Road 4, E2E gift address');
  await page.getByLabel('Search products by name, brand or SKU').fill(variant!.sku);
  await page
    .getByRole('listbox', { name: 'Matching products' })
    .getByRole('option', { name: new RegExp(variant!.sku) })
    .click();

  await page.getByRole('button', { name: 'Add a free gift' }).click();
  await page.getByLabel('Search the gift by product, brand or SKU').fill(variant!.sku);
  await page
    .getByRole('listbox', { name: 'Matching gifts' })
    .getByRole('option', { name: new RegExp(variant!.sku) })
    .click();
  await page.keyboard.press('Escape');
  const gifts = page.getByRole('region', { name: 'Free gifts' });
  await expect(gifts.getByText('Gift', { exact: true })).toBeVisible();
  await expect(page.getByText(/Free gifts · 1 item/)).toBeVisible();

  await expectNoSidewaysScroll(page, 'manual order form');
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await gifts.screenshot({ path: testInfo.outputPath(`gift-rows-${width}.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page
    .getByRole('button', { name: /^Place (confirmed )?order$/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
  const orderId = page.url().split('/orders/')[1]!;

  const detail = await adminGet<{
    items: Array<{ isGift: boolean; unitPrice: number }>;
    subtotalAmount: number;
  }>(page.request, `/admin/orders/${orderId}`);
  expect(detail.items.map((i) => [i.isGift, i.unitPrice > 0])).toEqual([
    [false, true],
    [true, false],
  ]);
  expect(detail.subtotalAmount).toBe(detail.items[0]!.unitPrice);
  expect(await variantStock(page.request, variant!.variantId)).toBe(stockBefore - 2);

  await expect(page.getByRole('cell', { name: /Gift/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Free', exact: true })).toBeVisible();
  await expectNoSidewaysScroll(page, 'order detail');
  await page.setViewportSize({ width: 320, height: 900 });
  await page.screenshot({ path: testInfo.outputPath('detail-320.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.goto(`${ADMIN_URL}/orders/${orderId}/invoice`);
  await expect(page.locator('.invoice-gift').first()).toHaveText('Gift');
  await page.screenshot({ path: testInfo.outputPath('invoice.png'), fullPage: true });

  await page.goto(`${ADMIN_URL}/orders/${orderId}`);
  await changeStatus(page, /^cancelled$/i, 'E2E: gift order test');
  await expect.poll(() => orderStatus(page.request, orderId)).toBe('cancelled');
  expect(await variantStock(page.request, variant!.variantId)).toBe(stockBefore);
});
