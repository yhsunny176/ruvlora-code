import { NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import type { AdminProductListQuery, AdminStockState } from '@ruvlora/shared';
import { db } from '../../database';
import {
  brands,
  fragranceNotes,
  productFaqs,
  productImages,
  productNotes,
  products,
  productVariants,
  relatedProducts,
} from '../../database/schema';

// Admin catalog reads: product list, stats and the hydrated editor record.
interface ProductImageUrlRow {
  productId: string;
  imageUrl: string;
  isPrimary: boolean;
}

/** One thumbnail per product: its primary image, else the first by sort order. */
export function pickPrimaryImageUrls(rows: readonly ProductImageUrlRow[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const img of rows) {
    if (img.isPrimary || !map[img.productId]) {
      map[img.productId] = img.imageUrl;
    }
  }
  return map;
}

export async function loadPrimaryImageUrls(productIds: string[]): Promise<Record<string, string>> {
  if (productIds.length === 0) return {};
  const imageRows = await db
    .select({
      productId: productImages.productId,
      imageUrl: productImages.imageUrl,
      isPrimary: productImages.isPrimary,
    })
    .from(productImages)
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.sortOrder));
  return pickPrimaryImageUrls(imageRows);
}

const COST_KEYS = new Set(['purchasePrice', 'basePurchasePrice']);

/** Deep-copies an admin response without purchase-price keys (callers lacking `products.costPrice`). */
export function withoutCost<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutCost) as T;
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !COST_KEYS.has(key))
        .map(([key, v]) => [key, withoutCost(v)]),
    ) as T;
  }
  return value;
}

/**
 * Per-product aggregate over active variants. Stock state is derived from live variant stock
 * rather than the manually set `products.stock_status` column, so the list never drifts.
 */
function adminVariantAggregate() {
  return db
    .select({
      productId: productVariants.productId,
      variantCount: sql<number>`count(*)::int`.as('variant_count'),
      totalStock: sql<number>`coalesce(sum(${productVariants.stockQuantity}), 0)::int`.as(
        'total_stock',
      ),
      anyLow:
        sql<boolean>`bool_or(${productVariants.stockQuantity} <= ${productVariants.lowStockThreshold})`.as(
          'any_low',
        ),
    })
    .from(productVariants)
    .where(eq(productVariants.isActive, true))
    .groupBy(productVariants.productId)
    .as('variant_agg');
}

function stockStateSql(agg: ReturnType<typeof adminVariantAggregate>) {
  return sql<AdminStockState>`CASE
    WHEN coalesce(${agg.totalStock}, 0) = 0 THEN 'out_of_stock'
    WHEN ${agg.anyLow} THEN 'low_stock'
    ELSE 'in_stock' END`;
}

export async function listAdminProducts(filters: AdminProductListQuery) {
  const { page, limit } = filters;
  const offset = (page - 1) * limit;
  const agg = adminVariantAggregate();
  const stockState = stockStateSql(agg);

  const conditions: SQL[] = [];
  if (filters.status === 'active') conditions.push(eq(products.isActive, true));
  if (filters.status === 'draft') conditions.push(eq(products.isActive, false));
  if (filters.brandId) conditions.push(eq(products.brandId, filters.brandId));
  if (filters.concentration) conditions.push(eq(products.concentration, filters.concentration));
  if (filters.gender) conditions.push(eq(products.gender, filters.gender));
  if (filters.stockState) conditions.push(sql`${stockState} = ${filters.stockState}`);
  if (filters.search) {
    const term = `%${filters.search}%`;
    const searchClause = or(
      ilike(products.name, term),
      ilike(products.slug, term),
      ilike(brands.name, term),
      ilike(products.skuPrefix, term),
    );
    if (searchClause) conditions.push(searchClause);
  }
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      concentration: products.concentration,
      gender: products.gender,
      skuPrefix: products.skuPrefix,
      isActive: products.isActive,
      basePurchasePrice: products.basePurchasePrice,
      basePrice: products.basePrice,
      discountType: products.discountType,
      discountValue: products.discountValue,
      brandId: products.brandId,
      brandName: brands.name,
      variantCount: sql<number>`coalesce(${agg.variantCount}, 0)`,
      totalStock: sql<number>`coalesce(${agg.totalStock}, 0)`,
      stockState,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .leftJoin(brands, eq(products.brandId, brands.id))
    .leftJoin(agg, eq(agg.productId, products.id))
    .where(whereClause)
    .orderBy(desc(products.updatedAt))
    .limit(limit)
    .offset(offset);

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(products)
    .leftJoin(brands, eq(products.brandId, brands.id))
    .leftJoin(agg, eq(agg.productId, products.id))
    .where(whereClause);

  const total = Number(countResult?.count ?? 0);
  const productIds = rows.map((row) => row.id);
  const mainVariantMap: Record<
    string,
    {
      sku: string;
      purchasePrice: string | null;
      price: string;
      discountType: string | null;
      discountValue: string | null;
    }
  > = {};
  let imagesMap: Record<string, string> = {};

  if (productIds.length > 0) {
    // Main variant first, then the smallest bottle: the first row per product is its headline SKU.
    const variantRows = await db
      .select({
        productId: productVariants.productId,
        sku: productVariants.sku,
        purchasePrice: productVariants.purchasePrice,
        price: productVariants.price,
        discountType: productVariants.discountType,
        discountValue: productVariants.discountValue,
      })
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .orderBy(desc(productVariants.isMain), asc(productVariants.volumeMl));

    for (const variant of variantRows) {
      mainVariantMap[variant.productId] ??= variant;
    }

    const imageRows = await db
      .select({
        productId: productImages.productId,
        imageUrl: productImages.imageUrl,
        isPrimary: productImages.isPrimary,
      })
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(asc(productImages.sortOrder));

    imagesMap = pickPrimaryImageUrls(imageRows);
  }

  const data = rows.map((row) => {
    const main = mainVariantMap[row.id];
    return {
      ...row,
      variantCount: Number(row.variantCount),
      totalStock: Number(row.totalStock),
      sku: main?.sku ?? null,
      purchasePrice: main?.purchasePrice ?? row.basePurchasePrice,
      price: main?.price ?? row.basePrice,
      discountType: main?.discountType ?? row.discountType,
      discountValue: main?.discountValue ?? row.discountValue,
      primaryImage: imagesMap[row.id] ?? null,
    };
  });

  return {
    data,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getAdminProductStats() {
  const agg = adminVariantAggregate();
  const stockState = stockStateSql(agg);
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      inStock: sql<number>`(count(*) filter (where ${stockState} = 'in_stock'))::int`,
      lowStock: sql<number>`(count(*) filter (where ${stockState} = 'low_stock'))::int`,
      outOfStock: sql<number>`(count(*) filter (where ${stockState} = 'out_of_stock'))::int`,
      // "This month" is the calendar month in Bangladesh time.
      addedThisMonth: sql<number>`(count(*) filter (where ${products.createdAt} >= (date_trunc('month', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka')))::int`,
    })
    .from(products)
    .leftJoin(agg, eq(agg.productId, products.id));

  return {
    total: Number(row?.total ?? 0),
    inStock: Number(row?.inStock ?? 0),
    lowStock: Number(row?.lowStock ?? 0),
    outOfStock: Number(row?.outOfStock ?? 0),
    addedThisMonth: Number(row?.addedThisMonth ?? 0),
  };
}

/** Whether the product is live; null when it does not exist. */
export async function getAdminProductIsActive(id: string): Promise<boolean | null> {
  const [row] = await db
    .select({ isActive: products.isActive })
    .from(products)
    .where(eq(products.id, id))
    .limit(1);
  return row ? row.isActive : null;
}

export async function getAdminProductById(id: string) {
  const [product] = await db
    .select({
      id: products.id,
      brandId: products.brandId,
      brandName: brands.name,
      brandSlug: brands.slug,
      name: products.name,
      slug: products.slug,
      shortDescription: products.shortDescription,
      descriptionJson: products.descriptionJson,
      features: products.features,
      concentration: products.concentration,
      gender: products.gender,
      scentFamily: products.scentFamily,
      skuPrefix: products.skuPrefix,
      tags: products.tags,
      seasons: products.seasons,
      occasions: products.occasions,
      longevity: products.longevity,
      sillage: products.sillage,
      perfumer: products.perfumer,
      releaseYear: products.releaseYear,
      isActive: products.isActive,
      isFeatured: products.isFeatured,
      isNewArrival: products.isNewArrival,
      stockStatus: products.stockStatus,
      basePurchasePrice: products.basePurchasePrice,
      basePrice: products.basePrice,
      discountType: products.discountType,
      discountValue: products.discountValue,
      sortOrder: products.sortOrder,
      metaTitle: products.metaTitle,
      metaDescription: products.metaDescription,
      ogImageUrl: products.ogImageUrl,
      canonicalUrl: products.canonicalUrl,
      noindex: products.noindex,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .leftJoin(brands, eq(products.brandId, brands.id))
    .where(eq(products.id, id))
    .limit(1);

  if (!product) {
    throw new NotFoundException(`Product not found: ${id}`);
  }

  const variants = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, id))
    .orderBy(asc(productVariants.volumeMl));

  const notes = await db
    .select({
      noteId: fragranceNotes.id,
      name: fragranceNotes.name,
      slug: fragranceNotes.slug,
      category: fragranceNotes.category,
      noteType: productNotes.noteType,
    })
    .from(productNotes)
    .innerJoin(fragranceNotes, eq(productNotes.noteId, fragranceNotes.id))
    .where(eq(productNotes.productId, id));

  const images = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, id))
    .orderBy(asc(productImages.sortOrder));

  const faqs = await db
    .select()
    .from(productFaqs)
    .where(eq(productFaqs.productId, id))
    .orderBy(asc(productFaqs.sortOrder));

  const relatedRows = await db
    .select({
      relatedProductId: relatedProducts.relatedProductId,
      sortOrder: relatedProducts.sortOrder,
      name: products.name,
      slug: products.slug,
      basePrice: products.basePrice,
    })
    .from(relatedProducts)
    .innerJoin(products, eq(relatedProducts.relatedProductId, products.id))
    .where(eq(relatedProducts.productId, id))
    .orderBy(asc(relatedProducts.sortOrder));
  const relatedImages = await loadPrimaryImageUrls(relatedRows.map((row) => row.relatedProductId));

  return {
    ...product,
    variants,
    notes,
    images,
    faqs,
    relatedProducts: relatedRows.map((row) => ({
      ...row,
      primaryImage: relatedImages[row.relatedProductId] ?? null,
    })),
  };
}
