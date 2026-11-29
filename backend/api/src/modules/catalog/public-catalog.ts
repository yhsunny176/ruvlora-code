import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm';
import type {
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

/** Lowest active variant price for the outer `products` row, falling back to base price. */
export const effectivePriceSql = sql<string>`coalesce((
  select min(${productVariants.price})
  from ${productVariants}
  where ${productVariants.productId} = ${products.id} and ${productVariants.isActive} = true
), ${products.basePrice})`;

export function buildPublicListWhere(query: PublicProductListQuery): SQL | undefined {
  const conditions: SQL[] = [eq(products.isActive, true)];

  if (query.gender) conditions.push(eq(products.gender, query.gender));
  if (query.concentration) conditions.push(eq(products.concentration, query.concentration));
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

  if (query.brand) {
    conditions.push(
      sql`${products.brandId} in (select ${brands.id} from ${brands} where ${brands.slug} = ${query.brand})`,
    );
  }

  if (query.note) {
    conditions.push(sql`exists (
      select 1 from ${productNotes}
      inner join ${fragranceNotes} on ${fragranceNotes.id} = ${productNotes.noteId}
      where ${productNotes.productId} = ${products.id} and ${fragranceNotes.slug} = ${query.note}
    )`);
  }

  if (query.search) {
    const like = `%${query.search}%`;
    conditions.push(sql`(
      ${products.name} ILIKE ${like}
      OR ${products.name} % ${query.search}
      OR ${products.brandId} in (select ${brands.id} from ${brands} where ${brands.name} ILIKE ${like})
    )`);
  }

  return and(...conditions);
}

export function buildPublicListOrderBy(sort: PublicProductSort): SQL[] {
  switch (sort) {
    case 'newest':
      return [desc(products.createdAt), asc(products.id)];
    case 'price_asc':
      return [sql`${effectivePriceSql} asc`, desc(products.createdAt), asc(products.id)];
    case 'price_desc':
      return [sql`${effectivePriceSql} desc`, desc(products.createdAt), asc(products.id)];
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
  stockQuantity: number;
  lowStockThreshold: number;
  isMain: boolean;
}

export interface PublicSummaryRow {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  brandSlug: string | null;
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
    price: Number(variant.price),
    compareAtPrice: toNumber(variant.compareAtPrice),
    isMain: variant.isMain,
    stockState: variantStockState(variant),
  };
}

export function toPublicSummary(
  row: PublicSummaryRow,
  variants: readonly PublicVariantRow[],
  primaryImage: PublicImage | null,
): PublicProductSummary {
  const cheapest = variants.reduce<PublicVariantRow | null>(
    (best, v) => (best === null || Number(v.price) < Number(best.price) ? v : best),
    null,
  );
  const sizesMl = [...new Set(variants.map((v) => v.volumeMl))].sort((a, b) => a - b);

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    brand: row.brandName && row.brandSlug ? { name: row.brandName, slug: row.brandSlug } : null,
    concentration: row.concentration,
    gender: row.gender,
    scentFamily: row.scentFamily,
    price: cheapest ? Number(cheapest.price) : Number(row.basePrice),
    compareAtPrice: cheapest ? toNumber(cheapest.compareAtPrice) : null,
    sizesMl,
    primaryImage,
    stockState: derivePublicStockState(variants),
    isFeatured: row.isFeatured,
    isNewArrival: row.isNewArrival,
    isBestSeller: Number(row.soldQuantity) >= BEST_SELLER_MIN_UNITS,
    createdAt: row.createdAt.toISOString(),
  };
}
