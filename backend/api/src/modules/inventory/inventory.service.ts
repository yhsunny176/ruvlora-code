import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { eq, desc, and, asc, ilike, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { stockLevel, type AdminInventoryList, type AdminInventoryQuery } from '@ruvlora/shared';
import { db } from '../../database';
import {
  brands,
  inventoryLogs,
  productImages,
  productVariants,
  products,
} from '../../database/schema';

const isOutSql = sql`${productVariants.stockQuantity} <= 0`;
const isLowSql = sql`${productVariants.stockQuantity} > 0 and ${productVariants.stockQuantity} <= ${productVariants.lowStockThreshold}`;

/** SQL filter for a stock-level tab. */
function stockFilterSql(stock: AdminInventoryQuery['stock']): SQL | undefined {
  switch (stock) {
    case 'attention':
      return sql`${productVariants.stockQuantity} <= ${productVariants.lowStockThreshold}`;
    case 'low':
      return isLowSql;
    case 'out':
      return isOutSql;
    case 'in':
      return sql`${productVariants.stockQuantity} > ${productVariants.lowStockThreshold}`;
    case 'all':
      return undefined;
  }
}

/** Escapes LIKE wildcards (\ % _) in user search text. */
const likeTerm = (value: string) => `%${value.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const AdjustInventoryDtoSchema = z.object({
  variantId: z.string().uuid('Valid variant ID required'),
  quantityChange: z
    .number()
    .int('Quantity change must be an integer')
    .refine((val) => val !== 0, 'Quantity change cannot be zero'),
  changeType: z.enum(['manual_restock', 'manual_adjustment', 'damage_writeoff']),
  note: z.string().min(2, 'Audit note is required').max(500),
});

export type AdjustInventoryDto = z.infer<typeof AdjustInventoryDtoSchema>;

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  /**
   * Variant stock list with a stock level per row. Default tab is low + out, lowest stock
   * first. `counts` (all / low / out) ignore the tab but respect the search.
   */
  async listStock(query: AdminInventoryQuery): Promise<AdminInventoryList> {
    const { page, limit } = query;
    const search = query.search?.trim();
    const searchWhere = search
      ? or(
          ilike(productVariants.sku, likeTerm(search)),
          ilike(products.name, likeTerm(search)),
          ilike(brands.name, likeTerm(search)),
        )
      : undefined;
    const where = and(searchWhere, stockFilterSql(query.stock));

    const imageSql = sql<string | null>`(
      select pi.image_url from ${productImages} pi where pi.product_id = ${products.id}
      order by pi.is_primary desc, pi.sort_order asc limit 1
    )`;

    const [rows, countRows] = await Promise.all([
      db
        .select({
          variantId: productVariants.id,
          sku: productVariants.sku,
          volumeMl: productVariants.volumeMl,
          stockQuantity: productVariants.stockQuantity,
          lowStockThreshold: productVariants.lowStockThreshold,
          isActive: productVariants.isActive,
          productId: products.id,
          productName: products.name,
          productSlug: products.slug,
          brandName: brands.name,
          imageUrl: imageSql,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .leftJoin(brands, eq(products.brandId, brands.id))
        .where(where)
        .orderBy(
          asc(productVariants.stockQuantity),
          asc(products.name),
          asc(productVariants.volumeMl),
        )
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({
          total: sql<number>`count(*) filter (where ${stockFilterSql(query.stock) ?? sql`true`})::int`,
          all: sql<number>`count(*)::int`,
          low: sql<number>`count(*) filter (where ${isLowSql})::int`,
          out: sql<number>`count(*) filter (where ${isOutSql})::int`,
        })
        .from(productVariants)
        .innerJoin(products, eq(productVariants.productId, products.id))
        .leftJoin(brands, eq(products.brandId, brands.id))
        .where(searchWhere),
    ]);

    const counts = countRows[0];
    const total = Number(counts?.total ?? 0);
    return {
      items: rows.map((row) => ({
        ...row,
        level: stockLevel(row.stockQuantity, row.lowStockThreshold),
      })),
      counts: {
        all: Number(counts?.all ?? 0),
        low: Number(counts?.low ?? 0),
        out: Number(counts?.out ?? 0),
      },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async listLogs(filters: {
    variantId?: string | undefined;
    changeType?: string | undefined;
    page?: number | undefined;
    limit?: number | undefined;
  }) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 30));
    const offset = (page - 1) * limit;

    const conditions = [];
    if (filters.variantId) {
      conditions.push(eq(inventoryLogs.variantId, filters.variantId));
    }
    if (filters.changeType) {
      conditions.push(eq(inventoryLogs.changeType, filters.changeType));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, countRows] = await Promise.all([
      db
        .select({
          id: inventoryLogs.id,
          variantId: inventoryLogs.variantId,
          changeType: inventoryLogs.changeType,
          quantityChange: inventoryLogs.quantityChange,
          previousStock: inventoryLogs.previousStock,
          newStock: inventoryLogs.newStock,
          referenceId: inventoryLogs.referenceId,
          note: inventoryLogs.note,
          createdAt: inventoryLogs.createdAt,
          sku: productVariants.sku,
          volumeMl: productVariants.volumeMl,
          productName: products.name,
        })
        .from(inventoryLogs)
        .leftJoin(productVariants, eq(inventoryLogs.variantId, productVariants.id))
        .leftJoin(products, eq(productVariants.productId, products.id))
        .where(whereClause)
        .orderBy(desc(inventoryLogs.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(inventoryLogs)
        .where(whereClause),
    ]);

    const total = countRows[0]?.count ?? 0;

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async adjustStock(dto: AdjustInventoryDto, adminUserId: string) {
    return db.transaction(async (tx) => {
      const [variant] = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, dto.variantId))
        .for('update');

      if (!variant) {
        throw new NotFoundException(`Variant not found: ${dto.variantId}`);
      }

      const previousStock = variant.stockQuantity;
      const newStock = previousStock + dto.quantityChange;

      if (newStock < 0) {
        throw new BadRequestException(`Adjustment would result in negative stock (${newStock})`);
      }

      await tx
        .update(productVariants)
        .set({
          stockQuantity: newStock,
          updatedAt: new Date(),
        })
        .where(eq(productVariants.id, variant.id));

      const [log] = await tx
        .insert(inventoryLogs)
        .values({
          variantId: variant.id,
          changeType: dto.changeType,
          quantityChange: dto.quantityChange,
          previousStock,
          newStock,
          referenceId: adminUserId,
          note: dto.note,
        })
        .returning();

      this.logger.log(
        `Inventory adjusted for ${variant.sku}: ${previousStock} -> ${newStock} (${dto.changeType}) by ${adminUserId}`,
      );

      return {
        variantId: variant.id,
        sku: variant.sku,
        previousStock,
        newStock,
        logId: log?.id,
      };
    });
  }
}
