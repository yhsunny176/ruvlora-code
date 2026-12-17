import { NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type {
  PublicImage,
  PublicProductDetail,
  PublicProductListQuery,
  PublicProductListResponse,
  PublicProductSummary,
} from '@ruvlora/shared';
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
import {
  buildPublicListOrderBy,
  buildPublicListWhere,
  soldQuantitySql,
  toPublicSummary,
  toPublicVariant,
  withActiveVariantId,
  type PublicSummaryRow,
  type PublicVariantRow,
} from './public-catalog';

// Storefront catalog reads. Only active products; no cost or raw stock.

const PUBLIC_RELATED_LIMIT = 8;

function publicSummarySelect() {
  return {
    id: products.id,
    name: products.name,
    slug: products.slug,
    brandName: brands.name,
    brandSlug: brands.slug,
    brandCategory: brands.category,
    concentration: products.concentration,
    gender: products.gender,
    scentFamily: products.scentFamily,
    basePrice: products.basePrice,
    isFeatured: products.isFeatured,
    isNewArrival: products.isNewArrival,
    soldQuantity: soldQuantitySql.mapWith(Number),
    createdAt: products.createdAt,
  };
}

async function fetchPublicVariants(productIds: string[]): Promise<PublicVariantRow[]> {
  if (productIds.length === 0) return [];
  return db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      variantType: productVariants.variantType,
      variantName: productVariants.variantName,
      volumeMl: productVariants.volumeMl,
      price: productVariants.price,
      compareAtPrice: productVariants.compareAtPrice,
      discountType: productVariants.discountType,
      discountValue: productVariants.discountValue,
      stockQuantity: productVariants.stockQuantity,
      lowStockThreshold: productVariants.lowStockThreshold,
      isMain: productVariants.isMain,
      note: productVariants.note,
    })
    .from(productVariants)
    .where(and(inArray(productVariants.productId, productIds), eq(productVariants.isActive, true)))
    .orderBy(asc(productVariants.volumeMl), asc(productVariants.price));
}

/** Attach active variants and the primary image to summary rows, preserving row order. */
async function hydratePublicSummaries(rows: PublicSummaryRow[]): Promise<PublicProductSummary[]> {
  const ids = rows.map((r) => r.id);
  if (ids.length === 0) return [];

  const [variants, images] = await Promise.all([
    fetchPublicVariants(ids),
    db
      .select({
        productId: productImages.productId,
        imageUrl: productImages.imageUrl,
        altText: productImages.altText,
        variantId: productImages.variantId,
      })
      .from(productImages)
      .where(inArray(productImages.productId, ids))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
  ]);

  const variantsByProduct = new Map<string, PublicVariantRow[]>();
  for (const v of variants) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }
  const activeVariantIds = new Set(variants.map((v) => v.id));
  const imageByProduct = new Map<string, PublicImage>();
  for (const img of images) {
    if (!imageByProduct.has(img.productId)) {
      imageByProduct.set(
        img.productId,
        withActiveVariantId(
          { url: img.imageUrl, alt: img.altText, variantId: img.variantId },
          activeVariantIds,
        ),
      );
    }
  }

  return rows.map((row) =>
    toPublicSummary(row, variantsByProduct.get(row.id) ?? [], imageByProduct.get(row.id) ?? null),
  );
}

export async function listProducts(
  query: PublicProductListQuery,
): Promise<PublicProductListResponse> {
  const where = buildPublicListWhere(query);
  const offset = (query.page - 1) * query.limit;

  const [rows, countRows] = await Promise.all([
    db
      .select(publicSummarySelect())
      .from(products)
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(where)
      .orderBy(...buildPublicListOrderBy(query.sort, query.search))
      .limit(query.limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(where),
  ]);

  const total = Number(countRows[0]?.count ?? 0);
  return {
    data: await hydratePublicSummaries(rows),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getProductBySlug(slug: string): Promise<PublicProductDetail> {
  const [product] = await db
    .select({
      ...publicSummarySelect(),
      shortDescription: products.shortDescription,
      descriptionJson: products.descriptionJson,
      features: products.features,
      tags: products.tags,
      seasons: products.seasons,
      occasions: products.occasions,
      longevity: products.longevity,
      sillage: products.sillage,
      perfumer: products.perfumer,
      releaseYear: products.releaseYear,
      metaTitle: products.metaTitle,
      metaDescription: products.metaDescription,
      ogImageUrl: products.ogImageUrl,
      canonicalUrl: products.canonicalUrl,
      noindex: products.noindex,
    })
    .from(products)
    .leftJoin(brands, eq(products.brandId, brands.id))
    .where(and(eq(products.slug, slug), eq(products.isActive, true)))
    .limit(1);

  if (!product) {
    throw new NotFoundException(`Perfume not found with slug: ${slug}`);
  }

  const [variants, notes, images, faqs, relatedRows] = await Promise.all([
    fetchPublicVariants([product.id]),
    db
      .select({
        name: fragranceNotes.name,
        slug: fragranceNotes.slug,
        category: fragranceNotes.category,
        iconUrl: fragranceNotes.iconUrl,
        noteType: productNotes.noteType,
      })
      .from(productNotes)
      .innerJoin(fragranceNotes, eq(productNotes.noteId, fragranceNotes.id))
      .where(eq(productNotes.productId, product.id)),
    db
      .select({
        url: productImages.imageUrl,
        alt: productImages.altText,
        variantId: productImages.variantId,
      })
      .from(productImages)
      .where(eq(productImages.productId, product.id))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder)),
    db
      .select({ id: productFaqs.id, question: productFaqs.question, answer: productFaqs.answer })
      .from(productFaqs)
      .where(and(eq(productFaqs.productId, product.id), eq(productFaqs.isActive, true)))
      .orderBy(asc(productFaqs.sortOrder)),
    db
      .select(publicSummarySelect())
      .from(relatedProducts)
      .innerJoin(products, eq(relatedProducts.relatedProductId, products.id))
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(and(eq(relatedProducts.productId, product.id), eq(products.isActive, true)))
      .orderBy(asc(relatedProducts.sortOrder))
      .limit(PUBLIC_RELATED_LIMIT),
  ]);

  const activeVariantIds = new Set(variants.map((v) => v.id));
  const publicImages = images.map((img) => withActiveVariantId(img, activeVariantIds));

  const notesFor = (tier: string) =>
    notes
      .filter((n) => n.noteType === tier)
      .map((n) => ({ name: n.name, slug: n.slug, category: n.category, iconUrl: n.iconUrl }));

  return {
    ...toPublicSummary(product, variants, publicImages[0] ?? null),
    shortDescription: product.shortDescription,
    descriptionJson: product.descriptionJson,
    features: product.features,
    tags: product.tags,
    seasons: product.seasons,
    occasions: product.occasions,
    longevity: product.longevity,
    sillage: product.sillage,
    perfumer: product.perfumer,
    releaseYear: product.releaseYear,
    seo: {
      metaTitle: product.metaTitle,
      metaDescription: product.metaDescription,
      ogImageUrl: product.ogImageUrl,
      canonicalUrl: product.canonicalUrl,
      noindex: product.noindex,
    },
    variants: variants.map(toPublicVariant),
    images: publicImages,
    notePyramid: { top: notesFor('top'), heart: notesFor('heart'), base: notesFor('base') },
    faqs,
    related: await hydratePublicSummaries(relatedRows),
  };
}
