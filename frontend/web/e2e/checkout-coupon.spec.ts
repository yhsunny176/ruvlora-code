/**
 * F-36: a coupon check answered for an older bag must not be applied, and Enter must not
 * start a second check while one is in flight. The coupon API is mocked (discount = 100 per
 * unit, answered after a delay); needs only the web app on :3000.
 */
import { expect, test, type Page } from '@playwright/test';

const ITEM = {
  id: '00000000-0000-4000-8000-0000000000f3',
  productId: '00000000-0000-4000-8000-0000000000f2',
  variantId: '00000000-0000-4000-8000-0000000000f3',
  slug: 'e2e-coupon-perfume',
  name: 'E2E Coupon Perfume',
  brand: 'E2E',
  concentration: 'EDP',
  sizeMl: 100,
  priceBdt: 5000,
  imageSrc: '/favicon.ico',
  imageAlt: 'E2E Coupon Perfume',
  quantity: 1,
  maxStock: 5,
};

async function mockCouponPreview(page: Page, bodies: { quantity: number }[]): Promise<void> {
  await page.route(/\/checkout\/coupon-preview/, async (route) => {
    const body = route.request().postDataJSON() as { code: string; items: { quantity: number }[] };
    const quantity = body.items.reduce((sum, item) => sum + item.quantity, 0);
    bodies.push({ quantity });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        code: body.code,
        subtotal: 5000 * quantity,
        discount: 100 * quantity,
      }),
    });
  });
}

test('a coupon answer for an older bag is dropped and the new bag is re-checked', async ({
  page,
}) => {
  const requests: { quantity: number }[] = [];
  await mockCouponPreview(page, requests);
  await page.addInitScript((item) => {
    localStorage.setItem(
      'ruvlora-cart-storage',
      JSON.stringify({ state: { items: [item] }, version: 2 }),
    );
  }, ITEM);

  await page.goto('/checkout');
  await page.locator('#checkout-coupon').fill('save10');
  await page.locator('#checkout-coupon').press('Enter');
  await expect(page.getByRole('button', { name: 'CHECKING…' })).toBeVisible();
  // Enter again while the check is in flight: no second request for the same bag.
  await page.locator('#checkout-coupon').press('Enter');
  await page.getByRole('button', { name: `Increase quantity of ${ITEM.name}` }).click();

  await expect(page.getByText(/Code SAVE10 applied/)).toContainText('200');
  await expect(page.getByRole('button', { name: 'APPLY' })).toBeEnabled();
  expect(requests).toEqual([{ quantity: 1 }, { quantity: 2 }]);
});
