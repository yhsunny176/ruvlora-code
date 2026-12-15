import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { resolveVariantPricing } from '@ruvlora/shared';
import type {
  BrandCategory,
  PublicImage,
  PublicProductListQuery,
  PublicProductSort,
  PublicProductSummary,
  PublicStockState,
  PublicVariant,
} from '@ruvlora/shared';
import {
  brands,
  fragranceNotes,
  orderItems,
  orders,
  productNotes,
  productVariants,
  products,
} from '../../database/schema';

/** A product counts as a best seller once it has sold at least this many units. */
export const BEST_SELLER_MIN_UNITS = 1;

/** Units sold for the outer `products` row, excluding cancelled and returned orders. */
export const soldQuantitySql = sql<number>`(
  select coalesce(sum(${orderItems.quantity}), 0)::int
  from ${orderItems}
  inner join ${productVariants} on ${productVariants.id} = ${orderItems.variantId}
  inner join ${orders} on ${orders.id} = ${orderItems.orderId}
  where ${productVariants.productId} = ${products.id}
    and ${orders.status} not in ('cancelled', 'returned')
)`;

/**
 * A variant's price after its admin discount: SQL twin of `computeNetVariantPrice` in
 * `@ruvlora/shared` (percentage rounds to whole taka, flat is capped at the price).
 */
export const variantNetPriceSql = sql<string>`greatest(0, ${productVariants.price} - least(
  ${productVariants.price},
  case
    when ${productVariants.discountType} = 'percentage' and ${productVariants.discountValue} > 0
      then round(${productVariants.price} * ${productVariants.discountValue} / 100)
    when ${productVariants.discountType} = 'flat' and ${productVariants.discountValue} > 0
      then ${productVariants.discountValue}
    else 0
  end
))`;

/** The struck-through price: a manual compare-at price or the pre-discount selling price. */
const variantWasPriceSql = sql<string>`greatest(coalesce(${productVariants.compareAtPrice}, 0), ${productVariants.price})`;

/** The card's price pool: Full Presentation variants when the product has any active one, else all. */
const cardPricedVariantSql = sql`${productVariants.productId} = ${products.id} and ${productVariants.isActive} = true
  and (${productVariants.variantType} = 'full_presentation' or not exists (
    select 1 from ${productVariants} fp
    where fp.product_id = ${products.id} and fp.is_active = true
      and fp.variant_type = 'full_presentation'
  ))`;

/** Lowest net price in the card's price pool for the outer `products` row, else base price. */
export const effectivePriceSql = sql<string>`coalesce((
  select min(${variantNetPriceSql})
  from ${productVariants}
  where ${cardPricedVariantSql}
), ${products.basePrice})`;

/**
 * Fractional discount (0..1) of the cheapest variant in the card's price pool,
 * the same variant whose price the storefront card shows.
 */
export const discountRatioSql = sql<string>`coalesce((
  select case
    when ${variantWasPriceSql} > ${variantNetPriceSql}
      then (${variantWasPriceSql} - ${variantNetPriceSql}) / ${variantWasPriceSql}
    else 0 end
  from ${productVariants}
  where ${cardPricedVariantSql}
  order by ${variantNetPriceSql} asc
  limit 1
), 0)`;

export function buildPublicListWhere(query: PublicProductListQuery): SQL | undefined {
  const conditions: SQL[] = [eq(products.isActive, true)];

  if (query.gender) {
    // Shop behaviour: Men / Women also list unisex scents; Unisex lists only unisex.
    const genders = query.gender === 'unisex' ? ['unisex'] : [query.gender, 'unisex'];
    conditions.push(inArray(products.gender, genders));
  }
  if (query.concentration) conditions.push(inArray(products.concentration, query.concentration));
  if (query.scentFamily) conditions.push(eq(products.scentFamily, query.scentFamily));
  if (query.newArrival) conditions.push(eq(products.isNewArrival, true));
  if (query.featured) conditions.push(eq(products.isFeatured, true));
  if (query.bestSeller) conditions.push(sql`${soldQuantitySql} >= ${BEST_SELLER_MIN_UNITS}`);
  if (query.minPrice !== undefined) {
    conditions.push(sql`${effectivePriceSql} >= ${query.minPrice}`);
  }
  if (query.maxPrice !== undefined) {
    conditions.push(sql`${effectivePriceSql} <= ${query.maxPrice}`);
  }

  // Any selected bracket may match the price shown on the card (cheapest active variant).
  if (query.price) {
    const brackets = query.price.map(
      (range) => sql`${effectivePriceSql} between ${range.min} and ${range.max}`,
    );
    conditions.push(sql`(${sql.join(brackets, sql` or `)})`);
  }

  if (query.size) {
    conditions.push(sql`exists (
      select 1 from ${productVariants}
      where ${productVariants.productId} = ${products.id}
        and ${productVariants.isActive} = true
        and ${inArray(productVariants.volumeMl, query.size)}
    )`);
  }

  if (query.sale) conditions.push(sql`${discountRatioSql} > 0`);

  // A specific season also lists products marked All-Season.
  if (query.season) {
    const seasons = query.season === 'All-Season' ? ['All-Season'] : [query.season, 'All-Season'];
    const matches = seasons.map(
      (season) => sql`${products.seasons} @> ${JSON.stringify([season])}::jsonb`,
    );
    conditions.push(sql`(${sql.join(matches, sql` or `)})`);
  }

  if (query.brand) {
    conditions.push(
      sql`${products.brandId} in (select ${brands.id} from ${brands} where ${inArray(brands.slug, query.brand)})`,
    );
  }

  if (query.category) {
    conditions.push(
      sql`${products.brandId} in (select ${brands.id} from ${brands} where ${brands.category} = ${query.category})`,
    );
  }

  // Any selected value may match a note slug ("oud") or a note family ("woody").
  if (query.notes && query.notes.length > 0) {
    conditions.push(sql`exists (
      select 1 from ${productNotes}
      inner join ${fragranceNotes} on ${fragranceNotes.id} = ${productNotes.noteId}
      where ${productNotes.productId} = ${products.id}
        and (${inArray(fragranceNotes.slug, query.notes)}
          or lower(${fragranceNotes.category}) in (${sql.join(
            query.notes.map((n) => sql`${n}`),
            sql`, `,
          )}))
    )`);
  }

  if (query.search) {
    // Every word must match ("hawas ice" lists only Hawas Ice), in the name or the brand name.
    const words = query.search.split(/\s+/).filter(Boolean).slice(0, MAX_SEARCH_WORDS);
    for (const word of words) conditions.push(searchWordClause(word));
  }

  return and(...conditions);
}

const MAX_SEARCH_WORDS = 8;

/** One search word: in the product name, a typo of a name word (4+ chars), or in the brand name. */
function searchWordClause(word: string): SQL {
  const like = `%${escapeLike(word)}%`;
  // Short words skip typo matching: they match too loosely.
  // shortcut: word_similarity() >= 0.5 is not index-backed, fine for a few hundred products; switch to `<%` with a tuned threshold if the catalog grows large.
  const typo = word.length >= 4 ? sql`OR word_similarity(${word}, ${products.name}) >= 0.5` : sql``;
  return sql`(
    ${products.name} ILIKE ${like}
    ${typo}
    OR ${products.brandId} in (select ${brands.id} from ${brands} where ${brands.name} ILIKE ${like})
  )`;
}

/** Escapes `\`, `%` and `_` so a search term is matched literally by (I)LIKE. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&');
}

/** Name starts with the term > a word starts with it > contains it > brand/typo match. */
function searchRelevanceOrder(search: string): SQL[] {
  const term = escapeLike(search);
  return [
    sql`case
      when ${products.name} ILIKE ${`${term}%`} then 0
      when ' ' || ${products.name} ILIKE ${`% ${term}%`} then 1
      when ${products.name} ILIKE ${`%${term}%`} then 2
      else 3
    end asc`,
    sql`word_similarity(${search}, ${products.name}) desc`,
  ];
}

/** With a search term, the default `popular` sort ranks by relevance first. */
export function buildPublicListOrderBy(sort: PublicProductSort, search?: string): SQL[] {
  if (sort === 'popular' && search) {
    return [...searchRelevanceOrder(search), ...buildPublicListOrderBy(sort)];
  }
  switch (sort) {
    case 'newest':
      return [desc(products.createdAt), asc(products.id)];
    case 'price_asc':
      return [sql`${effectivePriceSql} asc`, desc(products.createdAt), asc(products.id)];
    case 'price_desc':
      return [sql`${effectivePriceSql} desc`, desc(products.createdAt), asc(products.id)];
    case 'best_selling':
      return [sql`${soldQuantitySql} desc`, desc(products.createdAt), asc(products.id)];
    case 'discount':
      return [sql`${discountRatioSql} desc`, sql`${effectivePriceSql} asc`, asc(products.id)];
    case 'popular':
    default:
      return [
        sql`${soldQuantitySql} desc`,
        desc(products.isFeatured),
        desc(products.sortOrder),
        desc(products.createdAt),
        asc(products.id),
      ];
  }
}

// ---------------------------------------------------------------------------
// Mapping (DB rows -> public payloads). Cost, SKU and raw stock never leave here.
// ---------------------------------------------------------------------------

export interface PublicVariantRow {
  id: string;
  productId: string;
  variantType: string;
  variantName: string | null;
  sku?: string;
  volumeMl: number;
  purchasePrice?: string | null;
  price: string;
  compareAtPrice: string | null;
  discountType: string | null;
  discountValue: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  isMain: boolean;
  note: string | null;
}

export interface PublicSummaryRow {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  brandSlug: string | null;
  brandCategory: string | null;
  concentration: string;
  gender: string;
  scentFamily: string | null;
  basePrice: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  soldQuantity: number;
  createdAt: Date;
}

type StockRow = Pick<PublicVariantRow, 'stockQuantity' | 'lowStockThreshold'>;

const toNumber = (value: string | null): number | null =>
  value === null || value === undefined ? null : Number(value);

/** Customer-facing price pair for a variant (discount applied). */
export function variantPricing(variant: PublicVariantRow) {
  return resolveVariantPricing({
    price: Number(variant.price),
    compareAtPrice: toNumber(variant.compareAtPrice),
    discountType: variant.discountType,
    discountValue: toNumber(variant.discountValue),
  });
}

function variantStockState(variant: StockRow): PublicStockState {
  if (variant.stockQuantity <= 0) return 'out_of_stock';
  if (variant.stockQuantity <= variant.lowStockThreshold) return 'low_stock';
  return 'in_stock';
}

/** Same rule as the admin list: no stock at all -> out, any variant low -> low, else in. */
export function derivePublicStockState(variants: readonly StockRow[]): PublicStockState {
  const total = variants.reduce((sum, v) => sum + Math.max(0, v.stockQuantity), 0);
  if (total === 0) return 'out_of_stock';
  if (variants.some((v) => v.stockQuantity <= v.lowStockThreshold)) return 'low_stock';
  return 'in_stock';
}

export function toPublicVariant(variant: PublicVariantRow): PublicVariant {
  return {
    id: variant.id,
    variantType: variant.variantType as PublicVariant['variantType'],
    variantName: variant.variantName,
    volumeMl: variant.volumeMl,
    ...variantPricing(variant),
    isMain: variant.isMain,
    stockState: variantStockState(variant),
    note: variant.note,
  };
}

/** Storefront only gets active variants, so a link to an archived one would dangle: show it as unlinked. */
export function withActiveVariantId<T extends { variantId: string | null }>(
  image: T,
  activeVariantIds: ReadonlySet<string>,
): T {
  return image.variantId && !activeVariantIds.has(image.variantId)
    ? { ...image, variantId: null }
    : image;
}

export function toPublicSummary(
  row: PublicSummaryRow,
  variants: readonly PublicVariantRow[],
  primaryImage: PublicImage | null,
): PublicProductSummary {
  // Cards price and sell the Full Presentation; other types only when there is none.
  const fullPresentation = variants.filter((v) => v.variantType === 'full_presentation');
  const pool = fullPresentation.length > 0 ? fullPresentation : variants;
  const cheapest = pool
    .map(variantPricing)
    .reduce<ReturnType<typeof variantPricing> | null>(
      (best, v) => (best === null || v.price < best.price ? v : best),
      null,
    );
  const sizesMl = [...new Set(variants.map((v) => v.volumeMl))].sort((a, b) => a - b);
  const byNetPrice = (list: readonly PublicVariantRow[]) =>
    list.map(toPublicVariant).sort((a, b) => a.price - b.price || a.volumeMl - b.volumeMl);
  const inStock = (list: readonly PublicVariant[]) =>
    list.find((v) => v.stockState !== 'out_of_stock');
  // shortcut: when every Full Presentation is sold out the card sells another type, but the
  // price sort/filter SQL still uses the Full Presentation price; align both if owners complain.
  const defaultVariant =
    inStock(byNetPrice(pool)) ?? inStock(byNetPrice(variants)) ?? byNetPrice(pool)[0] ?? null;

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand:
      row.brandName && row.brandSlug
        ? {
            name: row.brandName,
            slug: row.brandSlug,
            category: (row.brandCategory as BrandCategory | null) ?? null,
          }
        : null,
    concentration: row.concentration,
    gender: row.gender,
    scentFamily: row.scentFamily,
    price: cheapest ? cheapest.price : Number(row.basePrice),
    compareAtPrice: cheapest ? cheapest.compareAtPrice : null,
    sizesMl,
    defaultVariant,
    primaryImage,
    stockState: derivePublicStockState(variants),
    isFeatured: row.isFeatured,
    isNewArrival: row.isNewArrival,
    isBestSeller: Number(row.soldQuantity) >= BEST_SELLER_MIN_UNITS,
    createdAt: row.createdAt.toISOString(),
  };
}
