import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
  HttpException,
  Logger,
} from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import { revalidateStorefront } from '../../common/revalidate';
import { db } from '../../database';
import { isUniqueViolation } from '../../common/pg-errors';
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
  AdminProductBulkImport,
  AdminProductBulkImportResult,
  AdminProductBulkStatus,
  ProductInformationCreate,
  ProductInformationUpdate,
  ProductWorkspaceSave,
} from '@ruvlora/shared';
import { getPublishBlockers } from './product-publish-readiness';
import { getProductBySlug, listProducts } from './products-public.queries';
import {
  getAdminProductById,
  getAdminProductIsActive,
  getAdminProductStats,
  listAdminProducts,
} from './products-admin.queries';

export { pickPrimaryImageUrls, loadPrimaryImageUrls, withoutCost } from './products-admin.queries';

const DEFAULT_NOTE_CATEGORY = 'Aromatic';

/** The unique index is the real SKU check: it also covers a SKU taken mid-save (F-30). */
function skuClashToConflict(error: unknown): never {
  const pg = (error as { cause?: { constraint?: string; detail?: string } }).cause;
  if (isUniqueViolation(error) && pg?.constraint === 'product_variants_sku_unique') {
    const sku = /\(sku\)=\((.*)\) already exists/.exec(pg.detail ?? '')?.[1];
    throw new ConflictException(sku ? `SKU already exists: ${sku}` : 'SKU already exists');
  }
  throw error;
}

/** Drops undefined keys so a spread never blanks a stored value. */
function definedOnly<T extends object>(value: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}

/**
 * Catalog entry point: storefront reads (`products-public.queries.ts`) and admin reads
 * (`products-admin.queries.ts`) are delegated; admin writes live here.
 */
@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  readonly listProducts = listProducts;
  readonly getProductBySlug = getProductBySlug;
  readonly listAdminProducts = listAdminProducts;
  readonly getAdminProductStats = getAdminProductStats;
  readonly getAdminProductIsActive = getAdminProductIsActive;
  // A field, not an import call, so writes reach it through `this` (tests stub it).
  readonly getAdminProductById = getAdminProductById;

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
        const reasons = getPublishBlockers(record);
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

    const saving = db.transaction(async (tx) => {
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
    const productId = await saving.catch(skuClashToConflict);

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
        ...definedOnly(dto),
        notes: dto.notes ?? current.notes,
      });
      if (reasons.length > 0) {
        throw new BadRequestException({ message: 'Product is not ready to publish', reasons });
      }
    }

    await db.transaction(async (tx) => {
      // Every other key is a products column; Drizzle skips the undefined ones.
      const { notes: _notes, basePrice, occasions, ...fields } = dto;
      await tx
        .update(products)
        .set({
          ...fields,
          basePrice: basePrice?.toFixed(2),
          // The column is NOT NULL; null from the form means "none", as on create.
          occasions: occasions === null ? [] : occasions,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id));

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

  async triggerRevalidation(tag: string) {
    await revalidateStorefront(tag, this.logger);
  }
}
