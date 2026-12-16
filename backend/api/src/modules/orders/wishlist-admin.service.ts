import { Injectable, NotFoundException } from '@nestjs/common';
import { and, countDistinct, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import type {
  AdminWishlistCustomers,
  AdminWishlistList,
  AdminWishlistQuery,
  WishlistStockFilter,
} from '@ruvlora/shared';
import { db } from '../../database';
import {
  brands,
  customerProfiles,
  productImages,
  productVariants,
  products,
  wishlistItems,
} from '../../database/schema';

/** Stock of the product's active sizes (what a shopper could buy today). */
const activeStockSql = sql<number>`coalesce((
  select sum(v.stock_quantity) from ${productVariants} v
  where v.product_id = ${products.id} and v.is_active
), 0)::int`;

/** out = nothing left; low = some active size at or under its low-stock alert; else in. */
const levelSql = sql<'in' | 'low' | 'out'>`case
  when ${activeStockSql} <= 0 then 'out'
  when exists (
    select 1 from ${productVariants} v
    where v.product_id = ${products.id} and v.is_active and v.stock_quantity <= v.low_stock_threshold
  ) then 'low'
  else 'in' end`;

const imageSql = sql<string | null>`(
  select pi.image_url from ${productImages} pi where pi.product_id = ${products.id}
  order by pi.is_primary desc, pi.sort_order asc limit 1
)`;

/** Escapes LIKE wildcards (\ % _) in user search text. */
const likeTerm = (value: string) => `%${value.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Most wanted first: the products shoppers saved, ranked by how many saved them. */
@Injectable()
export class WishlistAdminService {
  async list(query: AdminWishlistQuery): Promise<AdminWishlistList> {
    const { page, limit } = query;
    const search = query.search?.trim();
    const searchWhere = search
      ? or(ilike(products.name, likeTerm(search)), ilike(brands.name, likeTerm(search)))
      : undefined;
    const where = and(searchWhere, levelFilter(query.stock));
    const saves = sql<number>`count(*)::int`;
    const lastSaved = sql<Date | string>`max(${wishlistItems.createdAt})`;

    const base = () =>
      db
        .select({
          productId: products.id,
          productName: products.name,
          brandName: brands.name,
          imageUrl: imageSql,
          isActive: products.isActive,
          saves,
          lastSavedAt: lastSaved,
          totalStock: activeStockSql,
          level: levelSql,
        })
        .from(wishlistItems)
        .innerJoin(products, eq(products.id, wishlistItems.productId))
        .leftJoin(brands, eq(brands.id, products.brandId));

    const [rows, totalRows, levelRows, totalsRows] = await Promise.all([
      base()
        .where(where)
        .groupBy(products.id, brands.name)
        .orderBy(desc(saves), desc(lastSaved), products.name)
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({ total: countDistinct(products.id) })
        .from(wishlistItems)
        .innerJoin(products, eq(products.id, wishlistItems.productId))
        .leftJoin(brands, eq(brands.id, products.brandId))
        .where(where),
      db
        .select({ level: levelSql, count: countDistinct(products.id) })
        .from(wishlistItems)
        .innerJoin(products, eq(products.id, wishlistItems.productId))
        .leftJoin(brands, eq(brands.id, products.brandId))
        .where(searchWhere)
        .groupBy(levelSql),
      db.select({ saves, customers: countDistinct(wishlistItems.profileId) }).from(wishlistItems),
    ]);

    const byLevel = new Map(levelRows.map((r) => [r.level, Number(r.count)]));
    const total = Number(totalRows[0]?.total ?? 0);
    return {
      items: rows.map((r) => ({
        ...r,
        saves: Number(r.saves),
        totalStock: Number(r.totalStock),
        lastSavedAt: new Date(r.lastSavedAt).toISOString(),
      })),
      counts: {
        all: [...byLevel.values()].reduce((a, b) => a + b, 0),
        low: byLevel.get('low') ?? 0,
        out: byLevel.get('out') ?? 0,
      },
      totals: {
        saves: Number(totalsRows[0]?.saves ?? 0),
        customers: Number(totalsRows[0]?.customers ?? 0),
      },
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  /** Who saved one product, newest first. Contacts only for viewers allowed to see customers. */
  async customers(productId: string, showContacts: boolean): Promise<AdminWishlistCustomers> {
    const [product] = await db
      .select({ name: products.name })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' });
    }
    // shortcut: newest 500 savers only; page this list if one product ever passes that.
    const rows = await db
      .select({
        name: customerProfiles.fullName,
        email: customerProfiles.email,
        phone: customerProfiles.phone,
        customerId: customerProfiles.customerId,
        savedAt: wishlistItems.createdAt,
      })
      .from(wishlistItems)
      .innerJoin(customerProfiles, eq(customerProfiles.id, wishlistItems.profileId))
      .where(eq(wishlistItems.productId, productId))
      .orderBy(desc(wishlistItems.createdAt))
      .limit(500);
    return {
      productName: product.name,
      contactsHidden: !showContacts,
      customers: rows.map((r) => ({
        name: r.name,
        email: showContacts ? r.email : null,
        phone: showContacts ? r.phone : null,
        customerId: showContacts ? r.customerId : null,
        savedAt: new Date(r.savedAt).toISOString(),
      })),
    };
  }
}

function levelFilter(stock: WishlistStockFilter): SQL | undefined {
  return stock === 'all' ? undefined : sql`${levelSql} = ${stock}`;
}
