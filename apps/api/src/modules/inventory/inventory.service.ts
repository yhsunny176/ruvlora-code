import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { eq, desc, and, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../database';
import { inventoryLogs, productVariants, products } from '../../database/schema';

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
