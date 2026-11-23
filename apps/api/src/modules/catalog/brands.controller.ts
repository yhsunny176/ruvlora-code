import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { eq, desc } from 'drizzle-orm';
import { db } from '../../database';
import { brands } from '../../database/schema';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, Public } from '../auth/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BrandSchema, type Brand } from '@ruvlora/shared';

@Controller('catalog/brands')
export class BrandsController {
  @Get()
  @Public()
  async getBrands() {
    return db
      .select()
      .from(brands)
      .where(eq(brands.isActive, true))
      .orderBy(desc(brands.name));
  }

  @Get(':slug')
  @Public()
  async getBrandBySlug(@Param('slug') slug: string) {
    const [brand] = await db
      .select()
      .from(brands)
      .where(eq(brands.slug, slug))
      .limit(1);

    if (!brand) {
      throw new NotFoundException(`Brand not found with slug: ${slug}`);
    }

    return brand;
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('owner', 'manager')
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
        logoUrl: dto.logoUrl,
        description: dto.description,
        countryOfOrigin: dto.countryOfOrigin,
        isActive: dto.isActive !== undefined ? dto.isActive : true,
        metaTitle: dto.metaTitle,
        metaDescription: dto.metaDescription,
      })
      .returning();

    return newBrand;
  }
}
