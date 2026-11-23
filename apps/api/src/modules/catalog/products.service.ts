import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { eq, and, sql, desc, asc, gte, lte } from 'drizzle-orm';
import { db } from '../../database';
import {
  products,
  productVariants,
  productNotes,
  fragranceNotes,
  brands,
  productImages,
} from '../../database/schema';
import type { Product, Brand, FragranceNote } from '@ruvlora/shared';

export interface ProductQueryFilters {
  search?: string;
  brandSlug?: string;
  concentration?: string;
  gender?: string;
  noteSlug?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
  sort?: 'price_asc' | 'price_desc' | 'newest' | 'popular';
}

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  // ---------------------------------------------------------------------------
  // PUBLIC CATALOG QUERIES
  // ---------------------------------------------------------------------------

  async listProducts(filters: ProductQueryFilters) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(50, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    const conditions = [eq(products.isActive, true)];

    if (filters.concentration) {
      conditions.push(eq(products.concentration, filters.concentration));
    }

    if (filters.gender) {
      conditions.push(eq(products.gender, filters.gender));
    }

    if (filters.minPrice !== undefined) {
      conditions.push(gte(products.basePrice, filters.minPrice.toString()));
    }

    if (filters.maxPrice !== undefined) {
      conditions.push(lte(products.basePrice, filters.maxPrice.toString()));
    }

    if (filters.brandSlug) {
      const [brand] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.slug, filters.brandSlug))
        .limit(1);

      if (brand) {
        conditions.push(eq(products.brandId, brand.id));
      }
    }

    // Trigram Fuzzy Search on product name
    if (filters.search && filters.search.trim().length > 0) {
      const searchTerm = filters.search.trim();
      conditions.push(
        sql`(${products.name} ILIKE ${'%' + searchTerm + '%'} OR ${products.name} % ${searchTerm})`,
      );
    }

    // Sorting
    let orderByClause = desc(products.createdAt);
    if (filters.sort === 'price_asc') {
      orderByClause = asc(products.basePrice);
    } else if (filters.sort === 'price_desc') {
      orderByClause = desc(products.basePrice);
    } else if (filters.sort === 'popular') {
      orderByClause = desc(products.sortOrder);
    }

    // Query Products with Brand join
    const productList = await db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        concentration: products.concentration,
        gender: products.gender,
        basePrice: products.basePrice,
        isFeatured: products.isFeatured,
        brandId: products.brandId,
        brandName: brands.name,
        brandSlug: brands.slug,
        createdAt: products.createdAt,
      })
      .from(products)
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(and(...conditions))
      .orderBy(orderByClause)
      .limit(limit)
      .offset(offset);

    // Total Count
    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .where(and(...conditions));

    const total = Number(countResult?.count || 0);

    // Fetch primary images and variants for listed products
    const productIds = productList.map((p) => p.id);
    let variantsMap: Record<string, unknown[]> = {};
    let imagesMap: Record<string, string> = {};

    if (productIds.length > 0) {
      const allVariants = await db
        .select()
        .from(productVariants)
        .where(
          and(
            sql`${productVariants.productId} IN ${productIds}`,
            eq(productVariants.isActive, true),
          ),
        );

      for (const variant of allVariants) {
        if (!variantsMap[variant.productId]) {
          variantsMap[variant.productId] = [];
        }
        variantsMap[variant.productId]!.push(variant);
      }

      const allImages = await db
        .select()
        .from(productImages)
        .where(sql`${productImages.productId} IN ${productIds}`);

      for (const img of allImages) {
        if (img.isPrimary || !imagesMap[img.productId]) {
          imagesMap[img.productId] = img.imageUrl;
        }
      }
    }

    const items = productList.map((p) => ({
      ...p,
      primaryImage: imagesMap[p.id] || null,
      variants: variantsMap[p.id] || [],
    }));

    return {
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getProductBySlug(slug: string) {
    const [product] = await db
      .select({
        id: products.id,
        brandId: products.brandId,
        brandName: brands.name,
        brandSlug: brands.slug,
        name: products.name,
        slug: products.slug,
        descriptionJson: products.descriptionJson,
        concentration: products.concentration,
        gender: products.gender,
        basePrice: products.basePrice,
        isFeatured: products.isFeatured,
        metaTitle: products.metaTitle,
        metaDescription: products.metaDescription,
        ogImageUrl: products.ogImageUrl,
        canonicalUrl: products.canonicalUrl,
        noindex: products.noindex,
        createdAt: products.createdAt,
      })
      .from(products)
      .leftJoin(brands, eq(products.brandId, brands.id))
      .where(and(eq(products.slug, slug), eq(products.isActive, true)))
      .limit(1);

    if (!product) {
      throw new NotFoundException(`Perfume not found with slug: ${slug}`);
    }

    // Fetch Variants
    const variants = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.productId, product.id),
          eq(productVariants.isActive, true),
        ),
      )
      .orderBy(asc(productVariants.volumeMl));

    // Fetch Fragrance Note Pyramid (Top, Heart, Base)
    const notes = await db
      .select({
        noteId: fragranceNotes.id,
        name: fragranceNotes.name,
        slug: fragranceNotes.slug,
        category: fragranceNotes.category,
        iconUrl: fragranceNotes.iconUrl,
        noteType: productNotes.noteType,
      })
      .from(productNotes)
      .innerJoin(fragranceNotes, eq(productNotes.noteId, fragranceNotes.id))
      .where(eq(productNotes.productId, product.id));

    const notePyramid = {
      top: notes.filter((n) => n.noteType === 'top'),
      heart: notes.filter((n) => n.noteType === 'heart'),
      base: notes.filter((n) => n.noteType === 'base'),
    };

    // Fetch Images
    const images = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, product.id))
      .orderBy(asc(productImages.sortOrder));

    return {
      ...product,
      variants,
      notePyramid,
      images,
    };
  }

  // ---------------------------------------------------------------------------
  // ADMIN MUTATIONS
  // ---------------------------------------------------------------------------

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
    if (dto.notes && dto.notes.length > 0) {
      await db.insert(productNotes).values(
        dto.notes.map((n) => ({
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
      await fetch(`${storefrontUrl}/api/revalidate?tag=${tag}&secret=${secret}`, {
        method: 'POST',
      });
      this.logger.log(`Dispatched cache revalidation for tag: ${tag}`);
    } catch {
      // Revalidation failure should not abort DB mutation
      this.logger.warn(`Failed to dispatch revalidation to storefront for tag: ${tag}`);
    }
  }
}
