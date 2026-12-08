import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { eq, desc, and, asc, gte, ilike, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import {
  inventoryReferenceKind,
  MANUAL_INVENTORY_CHANGE_TYPES,
  stockLevel,
  type AdminInventoryList,
  type AdminInventoryLogItem,
  type AdminInventoryLogList,
  type AdminInventoryLogQuery,
  type AdminInventoryQuery,
} from '@ruvlora/shared';
import { db } from '../../database';
import {
  adminUsers,
  brands,
  inventoryLogs,
  orders,
  productImages,
  productVariants,
  products,
} from '../../database/schema';
import { dhakaDayRange } from '../orders/orders-admin.mappers';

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

/** One joined log row from SQL. */
export interface InventoryLogRow {
  id: string;
  variantId: string;
  changeType: string;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  referenceId: string | null;
  note: string | null;
  createdAt: Date | string;
  sku: string | null;
  volumeMl: number | null;
  productId: string | null;
  productName: string | null;
  orderNumber: string | null;
  adminName: string | null;
}

/** Shapes a log row; the reference is the order or the admin, by change type. */
export function toInventoryLogItem(row: InventoryLogRow): AdminInventoryLogItem {
  const kind = row.referenceId ? inventoryReferenceKind(row.changeType) : null;
  const reference: AdminInventoryLogItem['reference'] =
    kind === 'order'
      ? { kind, id: row.referenceId!, orderNumber: row.orderNumber }
      : kind === 'admin'
        ? { kind, id: row.referenceId!, name: row.adminName }
        : null;
  return {
    id: row.id,
    variantId: row.variantId,
    changeType: row.changeType,
    quantityChange: row.quantityChange,
    previousStock: row.previousStock,
    newStock: row.newStock,
    note: row.note,
    createdAt: new Date(row.createdAt).toISOString(),
    sku: row.sku,
    volumeMl: row.volumeMl,
    productId: row.productId,
    productName: row.productName,
    reference,
  };
}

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

  /**
   * Stock audit log, newest first, with the product/variant and a resolved reference: the order
   * for order-driven rows, the admin for manual ones. `totals` cover all rows matching the filters.
   */
  async listLogs(query: AdminInventoryLogQuery): Promise<AdminInventoryLogList> {
    const { page, limit } = query;
    const conditions: SQL[] = [];
    if (query.variantId) conditions.push(eq(inventoryLogs.variantId, query.variantId));
    if (query.changeType) conditions.push(eq(inventoryLogs.changeType, query.changeType));
    const { start, endExclusive } = dhakaDayRange(query.from, query.to);
    if (start) conditions.push(gte(inventoryLogs.createdAt, start));
    if (endExclusive) conditions.push(lt(inventoryLogs.createdAt, endExclusive));
    const search = query.search?.trim();
    if (search) {
      const searchWhere = or(
        ilike(productVariants.sku, likeTerm(search)),
        ilike(products.name, likeTerm(search)),
        ilike(orders.orderNumber, likeTerm(search)),
      );
      if (searchWhere) conditions.push(searchWhere);
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    // Order and admin ids share reference_id; the change type says which one it is.
    const orderJoin = and(
      eq(orders.id, inventoryLogs.referenceId),
      sql`${inventoryLogs.changeType} like 'order\\_%'`,
    );
    const adminJoin = and(
      eq(adminUsers.id, inventoryLogs.referenceId),
      inArray(inventoryLogs.changeType, [...MANUAL_INVENTORY_CHANGE_TYPES]),
    );

    const [rows, totalRows] = await Promise.all([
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
          productId: products.id,
          productName: products.name,
          orderNumber: orders.orderNumber,
          adminName: adminUsers.fullName,
        })
        .from(inventoryLogs)
        .leftJoin(productVariants, eq(inventoryLogs.variantId, productVariants.id))
        .leftJoin(products, eq(productVariants.productId, products.id))
        .leftJoin(orders, orderJoin)
        .leftJoin(adminUsers, adminJoin)
        .where(where)
        .orderBy(desc(inventoryLogs.createdAt), desc(inventoryLogs.id))
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({
          entries: sql<number>`count(*)::int`,
          unitsIn: sql<number>`coalesce(sum(${inventoryLogs.quantityChange}) filter (where ${inventoryLogs.quantityChange} > 0), 0)::int`,
          unitsOut: sql<number>`coalesce(-sum(${inventoryLogs.quantityChange}) filter (where ${inventoryLogs.quantityChange} < 0), 0)::int`,
          manual: sql<number>`count(*) filter (where ${inArray(inventoryLogs.changeType, [...MANUAL_INVENTORY_CHANGE_TYPES])})::int`,
        })
        .from(inventoryLogs)
        .leftJoin(productVariants, eq(inventoryLogs.variantId, productVariants.id))
        .leftJoin(products, eq(productVariants.productId, products.id))
        .leftJoin(orders, orderJoin)
        .where(where),
    ]);

    const totals = totalRows[0];
    const entries = Number(totals?.entries ?? 0);
    return {
      items: rows.map(toInventoryLogItem),
      totals: {
        entries,
        unitsIn: Number(totals?.unitsIn ?? 0),
        unitsOut: Number(totals?.unitsOut ?? 0),
        manual: Number(totals?.manual ?? 0),
      },
      meta: { page, limit, total: entries, totalPages: Math.ceil(entries / limit) },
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
