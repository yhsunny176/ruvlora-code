import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  NotFoundException,
  ConflictException,
  ParseUUIDPipe,
  Logger,
} from '@nestjs/common';
import { and, eq, asc, sql } from 'drizzle-orm';
import { db } from '../../database';
import { brands, products } from '../../database/schema';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthScope, Roles, Public } from '../auth/roles.decorator';
import { Can } from '../auth/can.decorator';
import { PermissionsGuard } from '../permissions/permissions.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BrandSchema, type Brand, type BrandCategory, type PublicBrand } from '@ruvlora/shared';

const BrandUpdateSchema = BrandSchema.partial();
type BrandUpdateDto = Partial<Brand>;

@Controller('catalog/brands')
export class BrandsController {
  private readonly logger = new Logger(BrandsController.name);

  @Get()
  @Public()
  async getBrands() {
    return db.select().from(brands).where(eq(brands.isActive, true)).orderBy(asc(brands.name));
  }

  /** Storefront brand list: active brands that have at least one published product. */
  @Get('published')
  @Public()
  async getPublishedBrands(): Promise<PublicBrand[]> {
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

  @Get('admin')
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('products.view')
  async listAdminBrands() {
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

  @Get(':slug')
  @Public()
  async getBrandBySlug(@Param('slug') slug: string) {
    const [brand] = await db.select().from(brands).where(eq(brands.slug, slug)).limit(1);

    if (!brand) {
      throw new NotFoundException(`Brand not found with slug: ${slug}`);
    }

    return brand;
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('brands.edit')
  async createBrand(@Body(new ZodValidationPipe(BrandSchema)) dto: Brand) {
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

    this.triggerBrandsRevalidation();
    return newBrand;
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('brands.edit')
  async updateBrand(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(BrandUpdateSchema)) dto: BrandUpdateDto,
  ) {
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

    const updatePayload: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (dto.name !== undefined) updatePayload['name'] = dto.name;
    if (dto.slug !== undefined) updatePayload['slug'] = dto.slug;
    if (dto.logoUrl !== undefined) updatePayload['logoUrl'] = dto.logoUrl;
    if (dto.description !== undefined) updatePayload['description'] = dto.description;
    if (dto.countryOfOrigin !== undefined) updatePayload['countryOfOrigin'] = dto.countryOfOrigin;
    if (dto.category !== undefined) updatePayload['category'] = dto.category;
    if (dto.isActive !== undefined) updatePayload['isActive'] = dto.isActive;
    if (dto.metaTitle !== undefined) updatePayload['metaTitle'] = dto.metaTitle;
    if (dto.metaDescription !== undefined) updatePayload['metaDescription'] = dto.metaDescription;

    const [updated] = await db
      .update(brands)
      .set(updatePayload)
      .where(eq(brands.id, id))
      .returning();

    this.triggerBrandsRevalidation();
    return updated;
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
  @AuthScope('admin')
  @Roles('owner', 'manager', 'staff')
  @Can('brands.edit')
  async deleteBrand(@Param('id', ParseUUIDPipe) id: string) {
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
    this.triggerBrandsRevalidation();
    return { deleted: true, id };
  }

  /** Brand name and category appear on product cards, so both tags are refreshed. */
  private triggerBrandsRevalidation(): void {
    const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:3000';
    const secret = process.env.REVALIDATE_SECRET || '';
    if (!secret) return;

    for (const tag of ['brands', 'products']) {
      void fetch(`${storefrontUrl}/api/revalidate?tag=${tag}`, {
        method: 'POST',
        headers: { 'x-revalidate-secret': secret },
      }).catch(() => {
        this.logger.warn(`Failed to dispatch storefront revalidation for tag: ${tag}`);
      });
    }
  }
}
