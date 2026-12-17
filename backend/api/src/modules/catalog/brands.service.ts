import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Brand, BrandCategory, PublicBrand } from '@ruvlora/shared';
import { revalidateStorefront } from '../../common/revalidate';
import { db } from '../../database';
import { brands, products } from '../../database/schema';

@Injectable()
export class BrandsService {
  private readonly logger = new Logger(BrandsService.name);

  listActive() {
    return db.select().from(brands).where(eq(brands.isActive, true)).orderBy(asc(brands.name));
  }

  /** Storefront brand list: active brands that have at least one published product. */
  async listPublished(): Promise<PublicBrand[]> {
    const rows = await db
      .select({
        id: brands.id,
        name: brands.name,
        slug: brands.slug,
        logoUrl: brands.logoUrl,
        description: brands.description,
        countryOfOrigin: brands.countryOfOrigin,
        category: brands.category,
        productCount: sql<number>`count(${products.id})::int`,
      })
      .from(brands)
      .innerJoin(products, and(eq(products.brandId, brands.id), eq(products.isActive, true)))
      .where(eq(brands.isActive, true))
      .groupBy(brands.id)
      .orderBy(asc(brands.name));
    return rows.map((row) => ({
      ...row,
      category: (row.category as BrandCategory | null) ?? null,
    }));
  }

  async listAdmin() {
    const [allBrands, productCounts] = await Promise.all([
      db.select().from(brands).orderBy(asc(brands.name)),
      db
        .select({
          brandId: products.brandId,
          count: sql<number>`count(*)::int`,
        })
        .from(products)
        .groupBy(products.brandId),
    ]);

    const countMap = new Map<string, number>();
    for (const row of productCounts) {
      if (row.brandId) {
        countMap.set(row.brandId, row.count);
      }
    }

    return allBrands.map((brand) => ({
      ...brand,
      productCount: countMap.get(brand.id) ?? 0,
    }));
  }

  async getBySlug(slug: string) {
    const [brand] = await db.select().from(brands).where(eq(brands.slug, slug)).limit(1);
    if (!brand) {
      throw new NotFoundException(`Brand not found with slug: ${slug}`);
    }
    return brand;
  }

  async create(dto: Brand) {
    const existing = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.slug, dto.slug))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException(`Brand slug already exists: ${dto.slug}`);
    }

    const [newBrand] = await db
      .insert(brands)
      .values({
        name: dto.name,
        slug: dto.slug,
        logoUrl: dto.logoUrl ?? null,
        description: dto.description ?? null,
        countryOfOrigin: dto.countryOfOrigin ?? null,
        category: dto.category ?? null,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        metaTitle: dto.metaTitle ?? null,
        metaDescription: dto.metaDescription ?? null,
      })
      .returning();

    this.revalidate();
    return newBrand;
  }

  async update(id: string, dto: Partial<Brand>) {
    const [existing] = await db.select().from(brands).where(eq(brands.id, id)).limit(1);
    if (!existing) {
      throw new NotFoundException(`Brand not found: ${id}`);
    }

    if (dto.slug && dto.slug !== existing.slug) {
      const [slugOwner] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.slug, dto.slug))
        .limit(1);
      if (slugOwner && slugOwner.id !== id) {
        throw new ConflictException(`Brand slug already exists: ${dto.slug}`);
      }
    }

    // Only the fields sent are written; Drizzle skips undefined keys.
    const [updated] = await db
      .update(brands)
      .set({
        name: dto.name,
        slug: dto.slug,
        logoUrl: dto.logoUrl,
        description: dto.description,
        countryOfOrigin: dto.countryOfOrigin,
        category: dto.category,
        isActive: dto.isActive,
        metaTitle: dto.metaTitle,
        metaDescription: dto.metaDescription,
        updatedAt: new Date(),
      })
      .where(eq(brands.id, id))
      .returning();

    this.revalidate();
    return updated;
  }

  async delete(id: string) {
    const [existing] = await db.select().from(brands).where(eq(brands.id, id)).limit(1);
    if (!existing) {
      throw new NotFoundException(`Brand not found: ${id}`);
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(products)
      .where(eq(products.brandId, id));

    if ((countResult?.count ?? 0) > 0) {
      throw new ConflictException(
        'Cannot delete brand with assigned products. Set it to Inactive instead.',
      );
    }

    await db.delete(brands).where(eq(brands.id, id));
    this.revalidate();
    return { deleted: true, id };
  }

  /** Brand name and category appear on product cards, so both tags are refreshed. */
  private revalidate(): void {
    void revalidateStorefront(['brands', 'products'], this.logger);
  }
}
