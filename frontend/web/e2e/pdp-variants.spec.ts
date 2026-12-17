/**
 * T11: PDP variant types end to end. Switch Full Presentation / Tester Unit / Decant, check sizes,
 * badge, "What you get" and gallery; Decant into the cart and through a COD order; admin shows the
 * stored "<ml> ml · Decant" label; the order is cancelled so stock comes back.
 *
 * Same local stack and env as `order-admin-journey.spec.ts` (Turnstile test secret on the API,
 * E2E_ADMIN_* for the admin step). E2E_VARIANTS_SLUG (default rayhaan-lion) must be published with
 * all three types, and an in-stock Decant with its own linked image; otherwise the test skips.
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
  variantStock,
} from './helpers';

const SLUG = process.env.E2E_VARIANTS_SLUG ?? 'rayhaan-lion';
const TYPE_LABELS = {
  full_presentation: 'Full Presentation',
  tester_unit: 'Tester Unit',
  decant: 'Decant',
} as const;
type VariantType = keyof typeof TYPE_LABELS;

interface PublicProduct {
  variants: { id: string; variantType: VariantType; volumeMl: number; stockState: string }[];
  images: { url: string; variantId: string | null }[];
}

const gallery = (page: Page) => page.locator('[data-product-gallery]');
const mainImage = (page: Page) => gallery(page).locator('img').first();
const sizeChips = (page: Page) =>
  page.getByRole('radiogroup', { name: /^Select (bottle|decant) size$/ });

test.describe.serial('PDP variant types', () => {
  let product: PublicProduct;
  let decant: PublicProduct['variants'][number];
  let decantImage = '';
  let orderNumber = '';

  test.beforeAll(async ({ request, baseURL }) => {
    const res = await request.get(`${baseURL}/api/v1/catalog/products/${SLUG}`);
    expect(res.ok(), `GET product ${SLUG}: ${res.status()}`).toBe(true);
    product = (await res.json()) as PublicProduct;
    const linked = (id: string) => product.images.filter((img) => img.variantId === id);
    decant = product.variants.find(
      (v) => v.variantType === 'decant' && v.stockState !== 'out_of_stock' && linked(v.id).length,
    )!;
    decantImage = decant
      ? new URL(linked(decant.id)[0]!.url).pathname + new URL(linked(decant.id)[0]!.url).search
      : '';
  });

  test('switching types swaps sizes, badge, texts and gallery', async ({ page }) => {
    const types = new Set(product.variants.map((v) => v.variantType));
    test.skip(types.size < 3 || !decant, `${SLUG} needs all 3 types and a linked in-stock decant`);

    const jsErrors: string[] = [];
    page.on('pageerror', (err) => jsErrors.push(err.message));
    // Resource 401s (guest) and 404s (a dev image) are data, not code errors.
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) {
        jsErrors.push(msg.text());
      }
    });

    // CLS as browsers report it: shifts within 500 ms of real input do not count.
    await page.addInitScript(() => {
      const w = window as unknown as { __cls: number };
      w.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as {
          value: number;
          hadRecentInput: boolean;
        }[])
          if (!e.hadRecentInput) w.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(`/product/${SLUG}`);
    await page.waitForLoadState('networkidle');
    const clsAtLoad = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    const tabs = page.getByRole('radiogroup', { name: 'Select product type' }).getByRole('radio');
    await expect(tabs).toHaveCount(3);

    const texts = new Set<string>();
    for (const type of Object.keys(TYPE_LABELS) as VariantType[]) {
      await page.getByRole('radio', { name: TYPE_LABELS[type], exact: true }).click();
      await expect(
        page.getByRole('radio', { name: TYPE_LABELS[type], exact: true }),
      ).toHaveAttribute('aria-checked', 'true');
      const sizes = product.variants
        .filter((v) => v.variantType === type)
        .map((v) => `${v.volumeMl} ml`);
      await expect(sizeChips(page).getByRole('radio')).toHaveText(sizes);

      const badge = page.locator('[data-variant-badge]');
      if (type === 'full_presentation') await expect(badge).toHaveCount(0);
      else await expect(badge).toHaveText(TYPE_LABELS[type]);

      texts.add((await page.locator('[data-variant-info]').innerText()).trim());
    }
    expect(texts.size, 'each type has its own "What you get" text').toBe(3);

    // The decant with its own image shows only that image; Full Presentation never shows it.
    await page.getByRole('radio', { name: 'Decant', exact: true }).click();
    await sizeChips(page)
      .getByRole('radio', { name: `${decant.volumeMl} ml` })
      .click();
    await expect(mainImage(page)).toHaveAttribute('src', new RegExp(`${escapeRe(decantImage)}$`));
    await page.getByRole('radio', { name: 'Full Presentation', exact: true }).click();
    await expect(mainImage(page)).not.toHaveAttribute('src', new RegExp(escapeRe(decantImage)));

    // Keyboard: arrows move the selected type and keep focus on it.
    await page.getByRole('radio', { name: 'Full Presentation', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Tester Unit', exact: true })).toBeFocused();
    await expect(page.locator('[data-variant-badge]')).toHaveText('Tester Unit');

    await page.waitForTimeout(600);
    const clsAfter = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(clsAfter - clsAtLoad, 'CLS added by switching variants').toBeLessThan(0.05);
    expect(jsErrors).toEqual([]);
  });

  test('a decant goes through the cart and a COD order with its label', async ({ page }) => {
    test.skip(!decant, `${SLUG} has no linked in-stock decant`);
    test.skip(!HAS_ADMIN, 'needs E2E_ADMIN_* to cancel the order and restore stock');
    await stubTurnstile(page);
    await routeApiOverride(page);

    await page.goto(`/product/${SLUG}`);
    await page.getByRole('radio', { name: 'Decant', exact: true }).click();
    await sizeChips(page)
      .getByRole('radio', { name: `${decant.volumeMl} ml` })
      .click();
    await page.getByRole('button', { name: /Add to Cart/ }).click();

    const row = page.locator('[data-cart-drawer] [data-cart-item-row]');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`Size: ${decant.volumeMl} ml · Decant`);
    await expect(row.locator('img')).toHaveAttribute(
      'src',
      new RegExp(`${escapeRe(decantImage)}$`),
    );

    await page.locator('[data-cart-checkout-link]').click();
    await page.waitForURL(/\/checkout/);
    await fillGuestDetails(page);
    await page.getByRole('button', { name: /confirm order/i }).click();
    await page.getByRole('button', { name: 'Confirm & Place Order' }).click();
    await page.waitForURL(/\/order-success\/RL-[\w-]+/);
    orderNumber = decodeURIComponent(page.url().split('/order-success/')[1]!.split(/[?#]/)[0]!);

    await signInAdmin(page);
    await page.goto(`${ADMIN_URL}/orders?q=${encodeURIComponent(orderNumber)}`);
    await page.getByRole('link', { name: orderNumber, exact: true }).first().click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}$/);
    const orderId = page.url().split('/orders/')[1]!;
    await expect(page.getByText(`${decant.volumeMl} ml · Decant`).first()).toBeVisible();

    // Clean up: cancelling the pending order returns the reserved unit.
    const stockWithOrder = await variantStock(page.request, decant.id);
    await changeStatus(page, /^cancelled$/i, 'E2E: PDP variants test cleanup');
    await expect.poll(() => orderStatus(page.request, orderId)).toBe('cancelled');
    expect(await variantStock(page.request, decant.id)).toBe(stockWithOrder + 1);
  });
});

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
