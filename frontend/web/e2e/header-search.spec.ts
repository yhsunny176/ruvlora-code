import { expect, test, type Page } from '@playwright/test';

/**
 * Header live search (tasks/todo-search.md S5). Runs against the local web server (:3000); the
 * catalog search API is stubbed so results are fixed and every request is counted.
 */

const product = (slug: string, name: string) => ({
  id: crypto.randomUUID(),
  name,
  slug,
  brand: { name: 'Rasasi', slug: 'rasasi', category: 'middle-eastern' },
  concentration: 'EDP',
  gender: 'unisex',
  scentFamily: null,
  price: 3000,
  compareAtPrice: null,
  sizesMl: [100],
  defaultVariant: null,
  primaryImage: null,
  stockState: 'in_stock',
  isFeatured: false,
  isNewArrival: false,
  isBestSeller: false,
  createdAt: '2026-11-01T00:00:00.000Z',
});

async function stubSearch(page: Page): Promise<string[]> {
  const terms: string[] = [];
  await page.route(
    (url) => url.pathname === '/api/v1/catalog/products',
    async (route) => {
      const term = new URL(route.request().url()).searchParams.get('search');
      if (!term) return route.fallback();
      terms.push(term);
      const data = term.startsWith('haw')
        ? [
            product('rasasi-hawas-ice-edp', 'Rasasi Hawas Ice EDP'),
            product('rasasi-hawas-black-edp', 'Rasasi Hawas Black EDP'),
          ]
        : [];
      await route.fulfill({
        json: { data, meta: { page: 1, limit: 6, total: data.length ? 12 : 0, totalPages: 1 } },
      });
    },
  );
  return terms;
}

test.describe('header live search', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('suggests while typing, one request per pause, arrows + Enter open the product', async ({
    page,
  }) => {
    const terms = await stubSearch(page);
    await page.goto('/');
    const box = page.getByRole('combobox', { name: 'Search fragrances' }).first();

    await box.pressSequentially('hawas', { delay: 40 });
    const listbox = page.getByRole('listbox', { name: 'Matching perfumes' });
    await expect(listbox.getByRole('option')).toHaveCount(2);
    await expect(page.getByRole('link', { name: 'See all 12 results' })).toHaveAttribute(
      'href',
      '/shop?q=hawas',
    );
    expect(terms).toEqual(['hawas']);

    await box.press('ArrowDown');
    await box.press('ArrowDown');
    await expect(listbox.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
    await box.press('Enter');
    await expect(page).toHaveURL(/\/product\/rasasi-hawas-black-edp$/);
  });

  test('Escape closes, no-match shows a message, Enter on the term opens the shop', async ({
    page,
  }) => {
    await stubSearch(page);
    await page.goto('/');
    const box = page.getByRole('combobox', { name: 'Search fragrances' }).first();

    await box.fill('hawas');
    await expect(page.getByRole('listbox')).toBeVisible();
    await box.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(box).toHaveAttribute('aria-expanded', 'false');

    await box.fill('zzqq');
    await expect(page.getByText('No perfumes match “zzqq”.')).toBeVisible();
    await box.press('Enter');
    await expect(page).toHaveURL(/\/shop\?q=zzqq$/);
  });
});
