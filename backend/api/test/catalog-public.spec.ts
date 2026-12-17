import { NotFoundException } from '@nestjs/common';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { PublicProductListQuerySchema } from '@ruvlora/shared';
import {
  buildPublicListWhere,
  buildPublicListOrderBy,
  derivePublicStockState,
  toPublicSummary,
  toPublicVariant,
  withActiveVariantId,
  type PublicVariantRow,
} from '../src/modules/catalog/public-catalog';
import { ProductsService } from '../src/modules/catalog/products.service';
import { db } from '../src/database';

jest.mock('../src/database', () => ({
  db: { select: jest.fn() },
}));

const dialect = new PgDialect();
const render = (fragment: SQL | undefined) => dialect.sqlToQuery(fragment!);
const parse = (input: Record<string, unknown>) => PublicProductListQuerySchema.parse(input);

const variant = (overrides: Partial<PublicVariantRow> = {}): PublicVariantRow => ({
  id: '11111111-1111-4111-8111-111111111111',
  productId: 'p1',
  variantType: 'full_presentation',
  variantName: null,
  sku: 'SKU-1',
  volumeMl: 100,
  purchasePrice: '900.00',
  price: '1500.00',
  compareAtPrice: '1800.00',
  discountType: null,
  discountValue: null,
  stockQuantity: 20,
  lowStockThreshold: 5,
  isMain: true,
  note: null,
  ...overrides,
});

describe('PublicProductListQuerySchema', () => {
  it('applies defaults and coerces query strings', () => {
    const q = parse({ page: '2', limit: '12', minPrice: '500', newArrival: 'true' });
    expect(q).toMatchObject({
      page: 2,
      limit: 12,
      minPrice: 500,
      newArrival: true,
      sort: 'popular',
    });
    expect(q.bestSeller).toBeUndefined();
  });

  it('rejects limits above 50, unknown sorts, bad slugs and inverted price ranges', () => {
    expect(() => parse({ limit: '51' })).toThrow();
    expect(() => parse({ sort: 'cheapest' })).toThrow();
    expect(() => parse({ brand: "x' or 1=1" })).toThrow();
    expect(() => parse({ minPrice: '900', maxPrice: '100' })).toThrow();
  });

  it('treats an empty brand slug as no filter', () => {
    expect(parse({ brand: '' }).brand).toBeUndefined();
  });

  it('parses the shop multi-select filters, sale and season', () => {
    const q = parse({
      brand: 'Lattafa,afnan',
      concentration: ['EDP', 'Extrait de Parfum'],
      size: '50,100',
      price: '1500-1999,3000-4999',
      sale: 'true',
      season: 'all-season',
    });
    expect(q.brand).toEqual(['lattafa', 'afnan']);
    expect(q.concentration).toEqual(['EDP', 'Extrait de Parfum']);
    expect(q.size).toEqual([50, 100]);
    expect(q.price).toEqual([
      { min: 1500, max: 1999 },
      { min: 3000, max: 4999 },
    ]);
    expect(q.sale).toBe(true);
    expect(q.season).toBe('All-Season');
    expect(parse({ season: 'WINTER' }).season).toBe('Winter');
  });

  it('rejects malformed multi-select values', () => {
    expect(() => parse({ concentration: 'Cologne' })).toThrow();
    expect(() => parse({ size: 'big' })).toThrow();
    expect(() => parse({ price: '1999-1500' })).toThrow();
    expect(() => parse({ price: 'cheap' })).toThrow();
    expect(() => parse({ season: 'monsoon' })).toThrow();
  });

  it('accepts several notes as a comma list or repeated params, deduplicated', () => {
    expect(parse({ notes: 'Oud, woody,oud' }).notes).toEqual(['oud', 'woody']);
    expect(parse({ notes: ['vanilla', 'amber'] }).notes).toEqual(['vanilla', 'amber']);
    expect(parse({ notes: ' , ' }).notes).toBeUndefined();
    expect(() => parse({ notes: 'oud;drop' })).toThrow();
    expect(() =>
      parse({ notes: Array.from({ length: 11 }, (_, i) => `n${i}`).join(',') }),
    ).toThrow();
  });

  it('accepts the brand category and the best-selling and discount sorts', () => {
    expect(parse({ category: 'middle-eastern' }).category).toBe('middle-eastern');
    expect(() => parse({ category: 'arabic' })).toThrow();
    expect(parse({ sort: 'best_selling' }).sort).toBe('best_selling');
    expect(parse({ sort: 'discount' }).sort).toBe('discount');
  });
});

describe('buildPublicListWhere', () => {
  it('always restricts to active (published) products', () => {
    const { sql, params } = render(buildPublicListWhere(parse({})));
    expect(sql).toContain('"products"."is_active" = $1');
    expect(params).toEqual([true]);
  });

  it('adds brand, note, gender, concentration, scent family and flag filters', () => {
    const { sql, params } = render(
      buildPublicListWhere(
        parse({
          brand: 'lattafa',
          category: 'niche',
          notes: 'oud,woody',
          gender: 'male',
          concentration: 'EDP',
          scentFamily: 'Woody',
          newArrival: 'true',
          featured: '1',
          bestSeller: 'true',
        }),
      ),
    );
    expect(sql).toMatch(/"brands"."slug" in \(\$\d+\)/);
    expect(sql).toContain('"brands"."category" =');
    expect(sql).toMatch(/"fragrance_notes"."slug" in \(\$\d+, \$\d+\)/);
    expect(sql).toMatch(/lower\("fragrance_notes"."category"\) in \(\$\d+, \$\d+\)/);
    expect(sql).toMatch(/"products"."gender" in \(\$\d+, \$\d+\)/);
    expect(sql).toMatch(/"products"."concentration" in \(\$\d+\)/);
    expect(sql).toContain('"products"."scent_family" =');
    expect(sql).toContain('"products"."is_new_arrival" =');
    expect(sql).toContain('"products"."is_featured" =');
    expect(sql).toMatch(/not in \('cancelled', 'returned'\)/);
    expect(params).toEqual(
      expect.arrayContaining([
        'lattafa',
        'niche',
        'oud',
        'woody',
        'male',
        'unisex',
        'EDP',
        'Woody',
      ]),
    );
  });

  it('limits the list to given product ids (wishlist page), still active only', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const { sql, params } = render(buildPublicListWhere(parse({ ids: id })));
    expect(sql).toContain('"products"."is_active" = $1');
    expect(sql).toContain('"products"."id" in ($2)');
    expect(params).toContain(id);
  });

  it('keeps unisex gender exact', () => {
    const { sql, params } = render(buildPublicListWhere(parse({ gender: 'unisex' })));
    expect(sql).toMatch(/"products"."gender" in \(\$\d+\)/);
    expect(params).toEqual([true, 'unisex']);
  });

  it('filters sizes on active variants, price brackets, sale and season', () => {
    const { sql, params } = render(
      buildPublicListWhere(
        parse({ size: '50,100', price: '500-1499,3000-4999', sale: 'true', season: 'winter' }),
      ),
    );
    expect(sql).toMatch(/"product_variants"."volume_ml" in \(\$\d+, \$\d+\)/);
    expect(sql).toMatch(/between \$\d+ and \$\d+ or .* between \$\d+ and \$\d+/s);
    expect(sql).toContain('coalesce("product_variants"."compare_at_price", 0)');
    expect(sql).toMatch(
      /"products"."seasons" @> \$\d+::jsonb or "products"."seasons" @> \$\d+::jsonb/,
    );
    expect(params).toEqual(
      expect.arrayContaining([50, 100, 500, 1499, 3000, 4999, '["Winter"]', '["All-Season"]']),
    );
  });

  it('matches only all-season products when that season is chosen', () => {
    const { sql, params } = render(buildPublicListWhere(parse({ season: 'all-season' })));
    expect(sql.match(/"products"."seasons" @>/g)).toHaveLength(1);
    expect(params).toContain('["All-Season"]');
  });

  it('filters price on the lowest active variant price after its discount', () => {
    const { sql, params } = render(
      buildPublicListWhere(parse({ minPrice: '1000', maxPrice: '5000' })),
    );
    expect(sql).toContain('min(greatest(0, "product_variants"."price" - least(');
    expect(sql).toContain(`"product_variants"."discount_type" = 'percentage'`);
    expect(sql).toContain(`"product_variants"."discount_type" = 'flat'`);
    expect(params).toEqual(expect.arrayContaining([1000, 5000]));
  });

  it('prices a product by its Full Presentation variants when it has any', () => {
    const { sql } = render(buildPublicListWhere(parse({ minPrice: '1000' })));
    expect(sql).toContain(`"product_variants"."variant_type" = 'full_presentation'`);
    expect(sql).toContain('or not exists (');
    expect(sql).toContain(`select 1 from "product_variants" fp`);
    expect(sql).toContain(`fp.variant_type = 'full_presentation'`);
  });

  it('searches product and brand names with a parameterised term', () => {
    const { sql, params } = render(buildPublicListWhere(parse({ search: 'oud wood' })));
    expect(sql).toContain('"products"."name" ILIKE');
    expect(sql).toContain('"brands"."name" ILIKE');
    expect(params).toEqual(expect.arrayContaining(['%oud%', '%wood%']));
  });

  it('requires every word to match, so "hawas ice" does not list every Hawas', () => {
    const { sql, params } = render(buildPublicListWhere(parse({ search: 'Hawas  ice' })));
    expect(sql).toMatch(/\)\s+and\s+\(/);
    expect(params).toEqual(expect.arrayContaining(['%Hawas%', '%ice%', 'Hawas']));
    // Typo matching only for words of 4+ characters.
    expect(params).not.toContain('ice');
  });

  it('tolerates typos per word for terms of 4+ characters only', () => {
    expect(render(buildPublicListWhere(parse({ search: 'haramian' }))).sql).toContain(
      'word_similarity(',
    );
    expect(render(buildPublicListWhere(parse({ search: 'abc' }))).sql).not.toContain(
      'word_similarity(',
    );
  });

  it('escapes LIKE wildcards so "50%" does not match every name', () => {
    const { params } = render(buildPublicListWhere(parse({ search: '50%_x\\' })));
    expect(params).toContain('%50\\%\\_x\\\\%');
  });
});

describe('buildPublicListOrderBy', () => {
  const orderSql = (sort: string, search?: string) =>
    buildPublicListOrderBy(parse({ sort }).sort, search)
      .map((part) => render(part).sql)
      .join(', ');

  it('ranks search matches by relevance before popularity on the default sort', () => {
    const parts = buildPublicListOrderBy('popular', 'dior');
    const { sql, params } = render(parts[0]);
    expect(sql).toMatch(/^case/);
    expect(params).toEqual(expect.arrayContaining(['dior%', '% dior%', '%dior%']));
    expect(render(parts[1]).sql).toContain('word_similarity(');
    expect(orderSql('popular', 'dior')).toContain('"products"."sort_order" desc');
  });

  it('keeps explicit sorts and empty searches unchanged', () => {
    expect(orderSql('price_asc', 'dior')).toBe(orderSql('price_asc'));
    expect(orderSql('popular', '')).toBe(orderSql('popular'));
  });

  it('sorts popular by units sold, then featured, then manual order', () => {
    const sql = orderSql('popular');
    expect(sql.indexOf('sum(')).toBeLessThan(sql.indexOf('"is_featured"'));
    expect(sql).toContain('"products"."sort_order" desc');
  });

  it('sorts newest by creation date and price by lowest variant price', () => {
    expect(orderSql('newest')).toMatch(/^"products"."created_at" desc/);
    expect(orderSql('price_asc')).toMatch(/min\(greatest\(0, "product_variants"."price".*\) asc/s);
    expect(orderSql('price_desc')).toMatch(
      /min\(greatest\(0, "product_variants"."price".*\) desc/s,
    );
  });

  it('sorts best selling by units sold only, then newest', () => {
    const sql = orderSql('best_selling');
    expect(sql).toMatch(/^\(\s*select coalesce\(sum\(/);
    expect(sql).not.toContain('"is_featured"');
    expect(sql).toContain('"products"."created_at" desc');
  });

  it('sorts discount by the cheapest variant percentage off, biggest first', () => {
    const sql = orderSql('discount');
    expect(sql).toContain('coalesce("product_variants"."compare_at_price", 0)');
    expect(sql).toMatch(
      /order by greatest\(0, "product_variants"."price".*asc\s+limit 1.*\) desc/s,
    );
  });
});

describe('stock state', () => {
  it('derives product state from active variants with the admin rule', () => {
    expect(derivePublicStockState([])).toBe('out_of_stock');
    expect(derivePublicStockState([variant({ stockQuantity: 0 })])).toBe('out_of_stock');
    expect(derivePublicStockState([variant({ stockQuantity: 3 })])).toBe('low_stock');
    expect(derivePublicStockState([variant(), variant({ stockQuantity: 0 })])).toBe('low_stock');
    expect(derivePublicStockState([variant()])).toBe('in_stock');
  });

  it('never exposes cost, SKU or raw stock on a public variant', () => {
    const pub = toPublicVariant(variant({ stockQuantity: 2 }));
    expect(pub).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      variantType: 'full_presentation',
      variantName: null,
      volumeMl: 100,
      price: 1500,
      compareAtPrice: 1800,
      isMain: true,
      stockState: 'low_stock',
      note: null,
    });
  });

  it('passes the stored shopper note through', () => {
    expect(toPublicVariant(variant({ note: 'Fresh 2026 batch' })).note).toBe('Fresh 2026 batch');
  });
});

describe('withActiveVariantId', () => {
  const active = new Set(['v-active']);
  it('keeps links to active variants and unlinked images', () => {
    const linked = { url: 'a.webp', alt: 'a', variantId: 'v-active' };
    const unlinked = { url: 'b.webp', alt: 'b', variantId: null };
    expect(withActiveVariantId(linked, active)).toEqual(linked);
    expect(withActiveVariantId(unlinked, active)).toEqual(unlinked);
  });
  it('drops a link to an inactive or deleted variant instead of exposing a dangling id', () => {
    expect(
      withActiveVariantId({ url: 'c.webp', alt: 'c', variantId: 'v-archived' }, active),
    ).toEqual({ url: 'c.webp', alt: 'c', variantId: null });
  });
});

describe('admin discounts on public prices', () => {
  it('sells a variant at its discounted price and strikes through the selling price', () => {
    expect(
      toPublicVariant(
        variant({
          price: '4500.00',
          compareAtPrice: null,
          discountType: 'flat',
          discountValue: '300.00',
        }),
      ),
    ).toMatchObject({ price: 4200, compareAtPrice: 4500 });
    expect(
      toPublicVariant(
        variant({
          price: '2850.00',
          compareAtPrice: null,
          discountType: 'percentage',
          discountValue: '5.00',
        }),
      ),
    ).toMatchObject({ price: 2707, compareAtPrice: 2850 });
  });

  it('picks the cheapest variant by discounted price for the summary', () => {
    const summary = toPublicSummary(
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Khamrah',
        slug: 'khamrah',
        brandName: null,
        brandSlug: null,
        brandCategory: null,
        concentration: 'EDP',
        gender: 'unisex',
        scentFamily: null,
        basePrice: '3000.00',
        isFeatured: false,
        isNewArrival: false,
        soldQuantity: 0,
        createdAt: new Date('2026-11-01T00:00:00Z'),
      },
      [
        variant({ price: '2000.00', compareAtPrice: null }),
        variant({
          price: '2500.00',
          compareAtPrice: null,
          discountType: 'percentage',
          discountValue: '40',
        }),
      ],
      null,
    );
    expect(summary).toMatchObject({ price: 1500, compareAtPrice: 2500 });
  });
});

describe('toPublicSummary', () => {
  const V_30 = '30303030-3030-4030-8030-303030303030';
  const V_50 = '50505050-5050-4050-8050-505050505050';
  const V_100 = '10010010-0100-4100-8100-100100100100';
  const row = {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Khamrah',
    slug: 'khamrah',
    brandName: 'Lattafa',
    brandSlug: 'lattafa',
    brandCategory: 'middle-eastern',
    concentration: 'EDP',
    gender: 'unisex',
    scentFamily: 'Gourmand',
    basePrice: '3000.00',
    isFeatured: false,
    isNewArrival: true,
    soldQuantity: 4,
    createdAt: new Date('2026-11-01T00:00:00Z'),
  };

  it('uses the cheapest variant for price and lists sizes ascending', () => {
    const summary = toPublicSummary(
      row,
      [
        variant({ volumeMl: 100, price: '4200.00', compareAtPrice: null }),
        variant({ volumeMl: 30, price: '1800.00', compareAtPrice: '2000.00', stockQuantity: 0 }),
      ],
      { url: 'products/khamrah.webp', alt: 'Khamrah bottle' },
    );
    expect(summary).toMatchObject({
      price: 1800,
      compareAtPrice: 2000,
      sizesMl: [30, 100],
      brand: { name: 'Lattafa', slug: 'lattafa', category: 'middle-eastern' },
      stockState: 'low_stock',
      isBestSeller: true,
      createdAt: '2026-11-01T00:00:00.000Z',
    });
  });

  it('exposes the cheapest in-stock variant as the default variant cards add to the cart', () => {
    const summary = toPublicSummary(
      row,
      [
        variant({ id: V_100, volumeMl: 100, price: '4200.00', compareAtPrice: null }),
        variant({ id: V_30, volumeMl: 30, price: '1800.00', stockQuantity: 0 }),
        variant({ id: V_50, volumeMl: 50, price: '4500.00', compareAtPrice: null }),
      ],
      null,
    );
    expect(summary.defaultVariant).toMatchObject({
      id: V_100,
      volumeMl: 100,
      price: 4200,
      stockState: 'in_stock',
    });
  });

  it('falls back to the cheapest variant when every variant is sold out', () => {
    const summary = toPublicSummary(
      row,
      [
        variant({ id: V_100, volumeMl: 100, price: '4200.00', stockQuantity: 0 }),
        variant({ id: V_30, volumeMl: 30, price: '1800.00', stockQuantity: 0 }),
      ],
      null,
    );
    expect(summary.defaultVariant).toMatchObject({ id: V_30, stockState: 'out_of_stock' });
  });

  it('shows the Full Presentation price and variant, never a cheaper tester or decant', () => {
    const summary = toPublicSummary(
      row,
      [
        variant({ id: V_100, volumeMl: 100, price: '2700.00', compareAtPrice: null }),
        variant({ id: V_30, variantType: 'tester_unit', isMain: false, price: '2300.00' }),
        variant({ id: V_50, variantType: 'decant', isMain: false, volumeMl: 5, price: '350.00' }),
      ],
      null,
    );
    expect(summary).toMatchObject({ price: 2700, compareAtPrice: null, sizesMl: [5, 100] });
    expect(summary.defaultVariant).toMatchObject({ id: V_100, variantType: 'full_presentation' });
  });

  it('keeps a sold-out Full Presentation on the card even when a decant is in stock', () => {
    const summary = toPublicSummary(
      row,
      [
        variant({ id: V_100, volumeMl: 100, price: '2700.00', stockQuantity: 0 }),
        variant({ id: V_50, variantType: 'decant', isMain: false, volumeMl: 5, price: '350.00' }),
      ],
      null,
    );
    expect(summary).toMatchObject({ price: 2700 });
    expect(summary.defaultVariant).toMatchObject({ id: V_100, stockState: 'out_of_stock' });
  });

  it('uses the cheapest variant when the product has no Full Presentation', () => {
    const summary = toPublicSummary(
      row,
      [
        variant({
          id: V_30,
          variantType: 'decant',
          volumeMl: 10,
          price: '600.00',
          compareAtPrice: null,
        }),
        variant({
          id: V_50,
          variantType: 'decant',
          volumeMl: 5,
          price: '350.00',
          compareAtPrice: null,
        }),
      ],
      null,
    );
    expect(summary).toMatchObject({ price: 350 });
    expect(summary.defaultVariant).toMatchObject({ id: V_50 });
  });

  it('falls back to base price and out of stock when there are no active variants', () => {
    const summary = toPublicSummary(
      { ...row, soldQuantity: 0, brandName: null, brandSlug: null },
      [],
      null,
    );
    expect(summary).toMatchObject({
      price: 3000,
      compareAtPrice: null,
      sizesMl: [],
      brand: null,
      primaryImage: null,
      stockState: 'out_of_stock',
      isBestSeller: false,
      defaultVariant: null,
    });
  });
});

describe('ProductsService.getProductBySlug (public)', () => {
  it('returns 404 for draft or missing products and only queries active ones', async () => {
    const where = jest.fn().mockReturnThis();
    const chain: any = {
      from: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where,
      limit: jest.fn().mockResolvedValue([]),
    };
    (db.select as jest.Mock).mockReturnValue(chain);

    await expect(new ProductsService().getProductBySlug('draft-perfume')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const { sql, params } = render(where.mock.calls[0][0]);
    expect(sql).toContain('"products"."is_active" =');
    expect(params).toEqual(expect.arrayContaining(['draft-perfume', true]));
  });
});
