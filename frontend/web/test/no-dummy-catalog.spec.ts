import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', 'src');
const PUBLIC_PRODUCTS = join(__dirname, '..', 'public', 'products');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const REMOVED_CONSTANTS = [
  'SHOP_CATALOG_PRODUCTS',
  'EXTRA_HOMEPAGE_PRODUCTS',
  'BEST_SELLING_PRODUCTS',
  'MEN_COLLECTION_PRODUCTS',
  'WOMEN_COLLECTION_PRODUCTS',
  'WINTER_FRAGRANCES',
  'BRAND_MARQUEE_ITEMS',
  'FEATURED_BRANDS_LIST',
  'BRAND_OF_THE_MONTH',
];

/** A hard-coded array of products, e.g. `const X: readonly ShopProduct[] = [`. */
const STATIC_PRODUCT_ARRAY = /:\s*(readonly\s+)?\w*(Product|Fragrance)\w*\[\]\s*=\s*\[/;

describe('storefront has no static catalog data', () => {
  const files = sourceFiles(SRC).map((path) => ({
    path: relative(SRC, path),
    text: readFileSync(path, 'utf8'),
  }));

  it('does not define the removed dummy catalog constants', () => {
    const hits = files.flatMap(({ path, text }) =>
      REMOVED_CONSTANTS.filter((name) => new RegExp(`\\b${name}\\b`).test(text)).map(
        (name) => `${path}: ${name}`,
      ),
    );
    expect(hits).toEqual([]);
  });

  it('does not hard-code arrays of products', () => {
    const hits = files.filter(({ text }) => STATIC_PRODUCT_ARRAY.test(text)).map((f) => f.path);
    expect(hits).toEqual([]);
  });

  it('ships no product photos, only the neutral placeholder', () => {
    expect(readdirSync(PUBLIC_PRODUCTS)).toEqual(['placeholder.svg']);
  });
});
