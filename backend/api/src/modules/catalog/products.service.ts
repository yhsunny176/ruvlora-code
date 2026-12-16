import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
  HttpException,
  Logger,
} from '@nestjs/common';
import { eq, and, or, ilike, sql, desc, asc, inArray, type SQL } from 'drizzle-orm';
import { db } from '../../database';
import {
  products,
  productVariants,
  productNotes,
  fragranceNotes,
  brands,
  productImages,
  productFaqs,
  relatedProducts,
  orderItems,
} from '../../database/schema';
import type {
  PublicImage,
  PublicProductDetail,
  PublicProductListQuery,
  PublicProductListResponse,
  PublicProductSummary,
  AdminProductBulkImport,
  AdminProductBulkImportResult,
  AdminProductBulkStatus,
  AdminProductListQuery,
  AdminStockState,
  Product,
  ProductInformationCreate,
  ProductInformationUpdate,
  ProductWorkspaceSave,
} from '@ruvlora/shared';
import { getPublishBlockers, type PublishReadinessRecord } from './product-publish-readiness';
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

const DEFAULT_NOTE_CATEGORY = 'Aromatic';

const PUBLIC_RELATED_LIMIT = 8;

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

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  // ---------------------------------------------------------------------------
  // PUBLIC CATALOG QUERIES (storefront). Only active products; no cost or raw stock.
  // ---------------------------------------------------------------------------

  private publicSummarySelect() {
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

  private async fetchPublicVariants(productIds: string[]): Promise<PublicVariantRow[]> {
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
      .where(
        and(inArray(productVariants.productId, productIds), eq(productVariants.isActive, true)),
      )
      .orderBy(asc(productVariants.volumeMl), asc(productVariants.price));
  }

  /** Attach active variants and the primary image to summary rows, preserving row order. */
  private async hydratePublicSummaries(rows: PublicSummaryRow[]): Promise<PublicProductSummary[]> {
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return [];

    const [variants, images] = await Promise.all([
      this.fetchPublicVariants(ids),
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

  async listProducts(query: PublicProductListQuery): Promise<PublicProductListResponse> {
    const where = buildPublicListWhere(query);
    const offset = (query.page - 1) * query.limit;

    const [rows, countRows] = await Promise.all([
      db
        .select(this.publicSummarySelect())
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
      data: await this.hydratePublicSummaries(rows),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getProductBySlug(slug: string): Promise<PublicProductDetail> {
    const [product] = await db
      .select({
        ...this.publicSummarySelect(),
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
      this.fetchPublicVariants([product.id]),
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
        .select(this.publicSummarySelect())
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
      related: await this.hydratePublicSummaries(relatedRows),
    };
  }

  // ---------------------------------------------------------------------------
  // ADMIN MUTATIONS
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // ADMIN CATALOG QUERIES & MUTATIONS
  // ---------------------------------------------------------------------------

  /**
   * Per-product aggregate over active variants. Stock state is derived from live variant stock
   * rather than the manually set `products.stock_status` column, so the list never drifts.
   */
  private adminVariantAggregate() {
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

  private stockStateSql(agg: ReturnType<ProductsService['adminVariantAggregate']>) {
    return sql<AdminStockState>`CASE
      WHEN coalesce(${agg.totalStock}, 0) = 0 THEN 'out_of_stock'
      WHEN ${agg.anyLow} THEN 'low_stock'
      ELSE 'in_stock' END`;
  }

  async listAdminProducts(filters: AdminProductListQuery) {
    const { page, limit } = filters;
    const offset = (page - 1) * limit;
    const agg = this.adminVariantAggregate();
    const stockState = this.stockStateSql(agg);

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

  async getAdminProductStats() {
    const agg = this.adminVariantAggregate();
    const stockState = this.stockStateSql(agg);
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

  /**
   * Publishes or unpublishes several products at once. Publishing re-checks each product
   * against the editor's publish schema and skips (with reasons) any that are incomplete.
   */
  async bulkSetAdminProductStatus(dto: AdminProductBulkStatus) {
    const skipped: Array<{ id: string; name: string | null; reasons: string[] }> = [];
    let updated = dto.ids;

    if (dto.isActive) {
      updated = [];
      for (const id of dto.ids) {
        let record: Awaited<ReturnType<ProductsService['getAdminProductById']>>;
        try {
          record = await this.getAdminProductById(id);
        } catch (error) {
          if (!(error instanceof NotFoundException)) throw error;
          skipped.push({ id, name: null, reasons: ['Product not found'] });
          continue;
        }
        const reasons = getPublishBlockers(record as unknown as PublishReadinessRecord);
        if (reasons.length > 0) {
          skipped.push({ id, name: record.name, reasons });
        } else {
          updated.push(id);
        }
      }
    }

    if (updated.length > 0) {
      await db
        .update(products)
        .set({ isActive: dto.isActive, updatedAt: new Date() })
        .where(inArray(products.id, updated));
      this.triggerRevalidation('products');
    }

    return { updated, skipped };
  }

  /** Whether the product is live; null when it does not exist. */
  async getAdminProductIsActive(id: string): Promise<boolean | null> {
    const [row] = await db
      .select({ isActive: products.isActive })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    return row ? row.isActive : null;
  }

  async getAdminProductById(id: string) {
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
    const relatedImages = await loadPrimaryImageUrls(
      relatedRows.map((row) => row.relatedProductId),
    );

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

  private slugifyForDraft(name: string): string {
    const base = name
      .toLowerCase()
      .trim()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 220);
    return base.length >= 2 ? base : `draft-product-${Date.now().toString(36)}`;
  }

  async saveAdminProductWorkspace(
    dto: ProductWorkspaceSave,
    existingId?: string,
    // keepCost: the caller can't see purchase price, so leave stored values alone (new rows get null).
    options: { revalidate?: boolean; keepCost?: boolean } = {},
  ) {
    let existingRecord: { id: string; slug: string } | undefined;
    if (existingId) {
      const [found] = await db
        .select({ id: products.id, slug: products.slug })
        .from(products)
        .where(eq(products.id, existingId))
        .limit(1);
      if (!found) {
        throw new NotFoundException(`Product not found: ${existingId}`);
      }
      existingRecord = found;
    }

    if (dto.brandId) {
      const [brand] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.id, dto.brandId))
        .limit(1);
      if (!brand) {
        throw new NotFoundException(`Brand not found: ${dto.brandId}`);
      }
    }

    const explicitSlug = dto.slug?.trim();
    let resolvedSlug = explicitSlug || existingRecord?.slug || this.slugifyForDraft(dto.name);

    const [slugOwner] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, resolvedSlug))
      .limit(1);

    if (slugOwner && slugOwner.id !== existingId) {
      if (explicitSlug) {
        throw new ConflictException(`Product slug already exists: ${resolvedSlug}`);
      }
      resolvedSlug = `${resolvedSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const isActive = dto.saveMode === 'publish';

    const productValues = {
      brandId: dto.brandId ?? null,
      name: dto.name,
      slug: resolvedSlug,
      shortDescription: dto.shortDescription ?? null,
      descriptionJson: dto.descriptionJson ?? { type: 'doc', content: [{ type: 'paragraph' }] },
      features: dto.features ?? [],
      concentration: dto.concentration ?? 'EDP',
      gender: dto.gender ?? 'unisex',
      scentFamily: dto.scentFamily ?? null,
      skuPrefix: dto.skuPrefix ?? null,
      tags: dto.tags ?? [],
      seasons: dto.seasons ?? [],
      occasions: dto.occasions ?? [],
      longevity: dto.longevity ?? null,
      // Only written when sent, so writers without a projection field never wipe it.
      ...(dto.sillage !== undefined ? { sillage: dto.sillage } : {}),
      stockStatus: dto.stockStatus ?? 'in_stock',
      isActive,
      isFeatured: dto.isFeatured ?? false,
      isNewArrival: dto.isNewArrival ?? false,
      basePurchasePrice:
        dto.basePurchasePrice !== undefined && dto.basePurchasePrice !== null
          ? dto.basePurchasePrice.toFixed(2)
          : null,
      basePrice: (dto.basePrice ?? 0).toFixed(2),
      discountType: dto.discountType ?? null,
      discountValue:
        dto.discountValue !== undefined && dto.discountValue !== null
          ? dto.discountValue.toFixed(2)
          : null,
      metaTitle: dto.metaTitle ?? null,
      metaDescription: dto.metaDescription ?? null,
    };

    const productId = await db.transaction(async (tx) => {
      let targetId = existingId;
      if (targetId) {
        await tx
          .update(products)
          .set({
            ...productValues,
            ...(options.keepCost ? { basePurchasePrice: undefined } : {}),
            updatedAt: new Date(),
          })
          .where(eq(products.id, targetId));
      } else {
        const [inserted] = await tx
          .insert(products)
          .values({
            ...productValues,
            ...(options.keepCost ? { basePurchasePrice: null } : {}),
          })
          .returning({ id: products.id });
        if (!inserted) {
          throw new Error('Failed to create product record');
        }
        targetId = inserted.id;
      }

      if (dto.notes !== undefined) {
        const uniqueNotes = await this.resolveProductNotes(tx, dto.notes);
        await tx.delete(productNotes).where(eq(productNotes.productId, targetId));
        if (uniqueNotes.length > 0) {
          await tx.insert(productNotes).values(
            uniqueNotes.map((n) => ({
              productId: targetId,
              noteId: n.noteId,
              noteType: n.noteType,
            })),
          );
        }
      }

      const skuToVariantId = new Map<string, string>();
      if (dto.variants !== undefined) {
        const existingVariants = await tx
          .select({ id: productVariants.id })
          .from(productVariants)
          .where(eq(productVariants.productId, targetId));
        const existingIds = new Set(existingVariants.map((v) => v.id));
        const retainedIds = new Set<string>();

        for (const variant of dto.variants) {
          const variantRow = {
            variantType: variant.variantType ?? 'full_presentation',
            variantName: variant.variantName ?? null,
            sku: variant.sku,
            volumeMl: variant.volumeMl,
            purchasePrice:
              variant.purchasePrice !== undefined && variant.purchasePrice !== null
                ? variant.purchasePrice.toFixed(2)
                : null,
            price: variant.price.toFixed(2),
            compareAtPrice:
              variant.compareAtPrice !== undefined && variant.compareAtPrice !== null
                ? variant.compareAtPrice.toFixed(2)
                : null,
            discountType: variant.discountType ?? null,
            discountValue:
              variant.discountValue !== undefined && variant.discountValue !== null
                ? variant.discountValue.toFixed(2)
                : null,
            stockQuantity: variant.stockQuantity,
            lowStockThreshold: variant.lowStockThreshold ?? 5,
            isActive: variant.isActive ?? true,
            isMain: variant.isMain ?? false,
            // undefined = writer did not send it (CSV import, old clients): Drizzle leaves the column as is.
            note: variant.note,
          };

          if (variant.id && existingIds.has(variant.id)) {
            retainedIds.add(variant.id);
            skuToVariantId.set(variant.sku, variant.id);
            await tx
              .update(productVariants)
              .set({
                ...variantRow,
                ...(options.keepCost ? { purchasePrice: undefined } : {}),
                // Stock moves only via Inventory adjust (row lock + log); a stale editor must not undo sales.
                stockQuantity: undefined,
                updatedAt: new Date(),
              })
              .where(eq(productVariants.id, variant.id));
          } else {
            const [insertedVariant] = await tx
              .insert(productVariants)
              .values({
                productId: targetId,
                ...variantRow,
                ...(options.keepCost ? { purchasePrice: null } : {}),
              })
              .returning({ id: productVariants.id, sku: productVariants.sku });
            if (insertedVariant) {
              skuToVariantId.set(insertedVariant.sku, insertedVariant.id);
            }
          }
        }

        const removedIds = existingVariants.map((v) => v.id).filter((vid) => !retainedIds.has(vid));

        if (removedIds.length > 0) {
          const referenced = await tx
            .select({ variantId: orderItems.variantId })
            .from(orderItems)
            .where(inArray(orderItems.variantId, removedIds));
          const referencedSet = new Set(referenced.map((r) => r.variantId));

          const deletableIds = removedIds.filter((vid) => !referencedSet.has(vid));
          const archiveIds = removedIds.filter((vid) => referencedSet.has(vid));

          if (deletableIds.length > 0) {
            await tx.delete(productVariants).where(inArray(productVariants.id, deletableIds));
          }
          if (archiveIds.length > 0) {
            await tx
              .update(productVariants)
              .set({ isActive: false, updatedAt: new Date() })
              .where(inArray(productVariants.id, archiveIds));
          }
        }
      }

      if (dto.images !== undefined) {
        await tx.delete(productImages).where(eq(productImages.productId, targetId));
        if (dto.images.length > 0) {
          await tx.insert(productImages).values(
            dto.images.map((img, idx) => ({
              productId: targetId,
              variantId:
                img.variantId ??
                (img.variantSku ? (skuToVariantId.get(img.variantSku) ?? null) : null),
              imageUrl: img.imageUrl,
              altText: img.altText || dto.name,
              sortOrder: img.sortOrder ?? idx,
              isPrimary: img.isPrimary ?? idx === 0,
            })),
          );
        }
      }

      if (dto.faqs !== undefined) {
        await tx.delete(productFaqs).where(eq(productFaqs.productId, targetId));
        if (dto.faqs.length > 0) {
          await tx.insert(productFaqs).values(
            dto.faqs.map((faq, idx) => ({
              productId: targetId,
              question: faq.question,
              answer: faq.answer,
              sortOrder: faq.sortOrder ?? idx,
              isActive: faq.isActive ?? true,
            })),
          );
        }
      }

      if (dto.relatedProductIds !== undefined) {
        await tx.delete(relatedProducts).where(eq(relatedProducts.productId, targetId));
        const uniqueRelatedIds = Array.from(
          new Set(dto.relatedProductIds.filter((rid) => rid !== targetId)),
        );
        if (uniqueRelatedIds.length > 0) {
          await tx.insert(relatedProducts).values(
            uniqueRelatedIds.map((rid, idx) => ({
              productId: targetId,
              relatedProductId: rid,
              sortOrder: idx,
            })),
          );
        }
      }

      return targetId;
    });

    if (options.revalidate !== false) this.triggerRevalidation('products');
    return this.getAdminProductById(productId);
  }

  /**
   * CSV bulk import: saves each product as a draft, one transaction per product, so one bad
   * product never blocks the rest. Drafts are not on the storefront, so nothing is revalidated.
   */
  async bulkImportAdminProducts(
    dto: AdminProductBulkImport,
    options: { keepCost?: boolean } = {},
  ): Promise<AdminProductBulkImportResult> {
    const result: AdminProductBulkImportResult = { created: [], failed: [] };

    for (const [index, product] of dto.products.entries()) {
      try {
        await this.assertImportSkusFree(product.variants?.map((v) => v.sku) ?? []);
        const saved = await this.saveAdminProductWorkspace(product, undefined, {
          revalidate: false,
          keepCost: options.keepCost === true,
        });
        result.created.push({ index, id: saved.id, name: saved.name, slug: saved.slug });
      } catch (error) {
        if (error instanceof HttpException && error.getStatus() < 500) {
          result.failed.push({ index, name: product.name, error: error.message });
        } else {
          this.logger.error(`Bulk import failed for "${product.name}"`, error as Error);
          result.failed.push({
            index,
            name: product.name,
            error: 'Could not save this product. Please try again.',
          });
        }
      }
    }

    return result;
  }

  /** SKUs are unique across the catalog; check before insert so the owner gets a clear reason. */
  private async assertImportSkusFree(skus: string[]): Promise<void> {
    const seen = new Set<string>();
    for (const sku of skus) {
      const key = sku.toLowerCase();
      if (seen.has(key)) throw new ConflictException(`SKU used twice in this product: ${sku}`);
      seen.add(key);
    }
    if (skus.length === 0) return;

    const taken = await db
      .select({ sku: productVariants.sku })
      .from(productVariants)
      .where(inArray(productVariants.sku, skus));
    if (taken.length > 0) {
      throw new ConflictException(`SKU already exists: ${taken.map((t) => t.sku).join(', ')}`);
    }
  }

  /**
   * Resolves comma-entered note names into fragrance_notes rows (find-or-create by slug)
   * and returns de-duplicated product_notes link values.
   */
  private async resolveProductNotes(
    executor: Pick<typeof db, 'select' | 'insert'>,
    notes: Array<{ name: string; noteType: string }> | undefined,
  ): Promise<Array<{ noteId: string; noteType: string }>> {
    if (!notes || notes.length === 0) return [];

    const nameBySlug = new Map<string, string>();
    const links: Array<{ slug: string; noteType: string }> = [];
    const seen = new Set<string>();
    for (const item of notes) {
      const name = item.name.trim().slice(0, 100);
      const slug = this.slugifyForDraft(name).slice(0, 100);
      if (!name || !slug) continue;
      const key = `${slug}:${item.noteType}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!nameBySlug.has(slug)) nameBySlug.set(slug, name);
      links.push({ slug, noteType: item.noteType });
    }
    if (links.length === 0) return [];

    const slugs = [...nameBySlug.keys()];
    const findBySlugs = () =>
      executor
        .select({ id: fragranceNotes.id, slug: fragranceNotes.slug })
        .from(fragranceNotes)
        .where(inArray(fragranceNotes.slug, slugs));

    let rows = await findBySlugs();
    const known = new Set(rows.map((r) => r.slug));
    const missing = slugs.filter((slug) => !known.has(slug));
    if (missing.length > 0) {
      await executor
        .insert(fragranceNotes)
        .values(
          missing.map((slug) => ({
            name: nameBySlug.get(slug) as string,
            slug,
            category: DEFAULT_NOTE_CATEGORY,
          })),
        )
        .onConflictDoNothing();
      rows = await findBySlugs();
    }

    const idBySlug = new Map(rows.map((r) => [r.slug, r.id]));
    return links.map((l) => {
      const noteId = idBySlug.get(l.slug);
      if (!noteId) {
        throw new ConflictException(`Could not save fragrance note: ${nameBySlug.get(l.slug)}`);
      }
      return { noteId, noteType: l.noteType };
    });
  }

  async createAdminProductInformation(dto: ProductInformationCreate) {
    if (dto.isActive) {
      throw new BadRequestException(
        'A new product has no variants or images yet. Create it as a draft, then publish it from the editor.',
      );
    }

    const [existingSlug] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, dto.slug))
      .limit(1);

    if (existingSlug) {
      throw new ConflictException(`Product slug already exists: ${dto.slug}`);
    }

    const [brand] = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.id, dto.brandId))
      .limit(1);

    if (!brand) {
      throw new NotFoundException(`Brand not found: ${dto.brandId}`);
    }

    const createdId = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(products)
        .values({
          brandId: dto.brandId,
          name: dto.name,
          slug: dto.slug,
          shortDescription: dto.shortDescription,
          descriptionJson: dto.descriptionJson,
          features: dto.features,
          concentration: dto.concentration,
          gender: dto.gender,
          scentFamily: dto.scentFamily ?? null,
          skuPrefix: dto.skuPrefix ?? null,
          tags: dto.tags,
          seasons: dto.seasons,
          occasions: dto.occasions ?? [],
          longevity: dto.longevity ?? null,
          sillage: dto.sillage ?? null,
          perfumer: dto.perfumer ?? null,
          releaseYear: dto.releaseYear ?? null,
          stockStatus: dto.stockStatus,
          isActive: dto.isActive,
          isFeatured: dto.isFeatured,
          isNewArrival: dto.isNewArrival,
          basePrice: (dto.basePrice ?? 0).toFixed(2),
        })
        .returning({ id: products.id });

      if (!inserted) {
        throw new Error('Failed to create product record');
      }

      const uniqueNotes = await this.resolveProductNotes(tx, dto.notes);
      if (uniqueNotes.length > 0) {
        await tx.insert(productNotes).values(
          uniqueNotes.map((n) => ({
            productId: inserted.id,
            noteId: n.noteId,
            noteType: n.noteType,
          })),
        );
      }

      return inserted.id;
    });

    this.triggerRevalidation('products');
    return this.getAdminProductById(createdId);
  }

  async updateAdminProductInformation(id: string, dto: ProductInformationUpdate) {
    const [existing] = await db
      .select({ id: products.id, slug: products.slug, isActive: products.isActive })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Product not found: ${id}`);
    }

    if (dto.slug && dto.slug !== existing.slug) {
      const [slugOwner] = await db
        .select({ id: products.id })
        .from(products)
        .where(eq(products.slug, dto.slug))
        .limit(1);

      if (slugOwner && slugOwner.id !== id) {
        throw new ConflictException(`Product slug already exists: ${dto.slug}`);
      }
    }

    if (dto.brandId) {
      const [brand] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.id, dto.brandId))
        .limit(1);

      if (!brand) {
        throw new NotFoundException(`Brand not found: ${dto.brandId}`);
      }
    }

    if (dto.isActive === true && !existing.isActive) {
      // Same gate as the editor's Publish and bulk publish, run on the product as it would be saved.
      const current = await this.getAdminProductById(id);
      const reasons = getPublishBlockers({
        ...current,
        ...dto,
        notes: dto.notes ?? current.notes,
      } as unknown as PublishReadinessRecord);
      if (reasons.length > 0) {
        throw new BadRequestException({ message: 'Product is not ready to publish', reasons });
      }
    }

    const updatePayload: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (dto.brandId !== undefined) updatePayload['brandId'] = dto.brandId;
    if (dto.name !== undefined) updatePayload['name'] = dto.name;
    if (dto.slug !== undefined) updatePayload['slug'] = dto.slug;
    if (dto.shortDescription !== undefined)
      updatePayload['shortDescription'] = dto.shortDescription;
    if (dto.descriptionJson !== undefined) updatePayload['descriptionJson'] = dto.descriptionJson;
    if (dto.features !== undefined) updatePayload['features'] = dto.features;
    if (dto.concentration !== undefined) updatePayload['concentration'] = dto.concentration;
    if (dto.gender !== undefined) updatePayload['gender'] = dto.gender;
    if (dto.scentFamily !== undefined) updatePayload['scentFamily'] = dto.scentFamily;
    if (dto.skuPrefix !== undefined) updatePayload['skuPrefix'] = dto.skuPrefix;
    if (dto.tags !== undefined) updatePayload['tags'] = dto.tags;
    if (dto.seasons !== undefined) updatePayload['seasons'] = dto.seasons;
    if (dto.occasions !== undefined) updatePayload['occasions'] = dto.occasions;
    if (dto.longevity !== undefined) updatePayload['longevity'] = dto.longevity;
    if (dto.sillage !== undefined) updatePayload['sillage'] = dto.sillage;
    if (dto.perfumer !== undefined) updatePayload['perfumer'] = dto.perfumer;
    if (dto.releaseYear !== undefined) updatePayload['releaseYear'] = dto.releaseYear;
    if (dto.stockStatus !== undefined) updatePayload['stockStatus'] = dto.stockStatus;
    if (dto.isActive !== undefined) updatePayload['isActive'] = dto.isActive;
    if (dto.isFeatured !== undefined) updatePayload['isFeatured'] = dto.isFeatured;
    if (dto.isNewArrival !== undefined) updatePayload['isNewArrival'] = dto.isNewArrival;
    if (dto.basePrice !== undefined) updatePayload['basePrice'] = dto.basePrice.toFixed(2);

    await db.transaction(async (tx) => {
      await tx.update(products).set(updatePayload).where(eq(products.id, id));

      if (dto.notes !== undefined) {
        const uniqueNotes = await this.resolveProductNotes(tx, dto.notes);
        await tx.delete(productNotes).where(eq(productNotes.productId, id));
        if (uniqueNotes.length > 0) {
          await tx.insert(productNotes).values(
            uniqueNotes.map((n) => ({
              productId: id,
              noteId: n.noteId,
              noteType: n.noteType,
            })),
          );
        }
      }
    });

    this.triggerRevalidation('products');
    return this.getAdminProductById(id);
  }

  async deleteAdminProduct(id: string) {
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Product not found: ${id}`);
    }

    const [referencedOrderItem] = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .innerJoin(productVariants, eq(orderItems.variantId, productVariants.id))
      .where(eq(productVariants.productId, id))
      .limit(1);

    if (referencedOrderItem) {
      throw new ConflictException(
        'Cannot delete product referenced by existing orders. Set publication status to Draft instead.',
      );
    }

    await db.delete(products).where(eq(products.id, id));
    this.triggerRevalidation('products');
    return { deleted: true, id };
  }

  async createProduct(dto: Product) {
    const existing = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, dto.slug))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException(`Product slug already exists: ${dto.slug}`);
    }

    // 1. Insert Master Product
    const [newProduct] = await db
      .insert(products)
      .values({
        brandId: dto.brandId,
        name: dto.name,
        slug: dto.slug,
        descriptionJson: dto.descriptionJson,
        concentration: dto.concentration,
        gender: dto.gender,
        basePrice: dto.basePrice.toString(),
        sortOrder: dto.sortOrder || 0,
        isFeatured: dto.isFeatured || false,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        metaTitle: dto.metaTitle,
        metaDescription: dto.metaDescription,
        ogImageUrl: dto.ogImageUrl,
        canonicalUrl: dto.canonicalUrl,
        noindex: dto.noindex || false,
      })
      .returning();

    if (!newProduct) {
      throw new Error('Failed to insert product record');
    }

    // 2. Insert Variants
    if (dto.variants && dto.variants.length > 0) {
      await db.insert(productVariants).values(
        dto.variants.map((v) => ({
          productId: newProduct.id,
          variantType: v.variantType ?? 'full_presentation',
          sku: v.sku,
          volumeMl: v.volumeMl,
          price: v.price.toString(),
          compareAtPrice: v.compareAtPrice ? v.compareAtPrice.toString() : null,
          stockQuantity: v.stockQuantity,
          lowStockThreshold: v.lowStockThreshold || 5,
          isActive: v.isActive !== undefined ? v.isActive : true,
        })),
      );
    }

    // 3. Insert Notes Pyramid
    const legacyNotes = await this.resolveProductNotes(db, dto.notes);
    if (legacyNotes.length > 0) {
      await db.insert(productNotes).values(
        legacyNotes.map((n) => ({
          productId: newProduct.id,
          noteId: n.noteId,
          noteType: n.noteType,
        })),
      );
    }

    this.triggerRevalidation('products');
    return newProduct;
  }

  async triggerRevalidation(tag: string) {
    const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:3000';
    const secret = process.env.REVALIDATE_SECRET || '';

    if (!secret) return;

    try {
      await fetch(`${storefrontUrl}/api/revalidate?tag=${encodeURIComponent(tag)}`, {
        method: 'POST',
        headers: { 'x-revalidate-secret': secret },
      });
      this.logger.log(`Dispatched cache revalidation for tag: ${tag}`);
    } catch {
      // Revalidation failure should not abort DB mutation
      this.logger.warn(`Failed to dispatch revalidation to storefront for tag: ${tag}`);
    }
  }
}
