import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { aliasedTable, and, desc, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import {
  FeaturedReviewsSettingsSchema,
  bdPhoneSpellings,
  type AdminReview,
  type AdminReviewCreate,
  type AdminReviewQuery,
  type AdminReviewsResponse,
  type PublicReview,
  type PublicReviewsQuery,
  type PublicReviewsResponse,
  type ReviewSubmit,
} from '@ruvlora/shared';
import { db } from '../../database';
import {
  adminUsers,
  auditLogs,
  customers,
  orderItems,
  orders,
  productVariants,
  products,
  reviews,
  siteSettings,
} from '../../database/schema';
import {
  customerPhoneList,
  findCustomerIdByPhone,
  type Executor,
} from '../customers/customer-contacts';
import { AntiFraudService } from '../orders/anti-fraud.service';

type ReviewRow = typeof reviews.$inferSelect;
type Actor = { id: string };

const notFound = () => new NotFoundException('Review not found');
const productNotFound = () => new NotFoundException('Product not found');

/** First word only: the storefront never shows a full name. */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? '';

export function toPublicReview(row: ReviewRow): PublicReview {
  return {
    id: row.id,
    name: firstName(row.customerName),
    city: row.city,
    rating: row.rating,
    comment: row.comment,
    verifiedPurchase: row.isVerifiedPurchase,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toAdminReview(
  row: ReviewRow & { productName: string; createdByName: string | null },
): AdminReview {
  return {
    id: row.id,
    productId: row.productId,
    productName: row.productName,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    customerId: row.customerId,
    city: row.city,
    rating: row.rating,
    comment: row.comment,
    verifiedPurchase: row.isVerifiedPurchase,
    status: row.status as AdminReview['status'],
    source: row.source as AdminReview['source'],
    createdBy: row.createdBy,
    createdByName: row.createdByName,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Verified purchase = a delivered order with this product, placed by the customer record or
 * from one of the given numbers (any spelling). Always computed here, never taken from a client.
 */
export async function hasDeliveredPurchase(
  ex: Executor,
  productId: string,
  who: { customerId: string | null; phones: readonly string[] },
): Promise<boolean> {
  const buyer: SQL[] = [];
  if (who.customerId) buyer.push(eq(orders.customerId, who.customerId));
  const spellings = [...new Set(who.phones.flatMap((p) => bdPhoneSpellings(p)))];
  if (spellings.length) buyer.push(inArray(orders.customerPhone, spellings));
  if (!buyer.length) return false;
  const [hit] = await ex
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .innerJoin(productVariants, eq(productVariants.id, orderItems.variantId))
    .where(
      and(eq(orders.status, 'delivered'), eq(productVariants.productId, productId), or(...buyer)),
    )
    .limit(1);
  return Boolean(hit);
}

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);
  constructor(private readonly antiFraud: AntiFraudService) {}

  private async activeProductId(slug: string): Promise<string> {
    const [product] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.isActive, true)))
      .limit(1);
    if (!product) throw productNotFound();
    return product.id;
  }

  /** Storefront form: Turnstile, then saved as `pending` (never public until approved). */
  async submit(slug: string, input: ReviewSubmit, ip: string): Promise<{ status: 'pending' }> {
    if (!(await this.antiFraud.verifyTurnstileToken(input.turnstileToken, ip))) {
      throw new ForbiddenException('Security verification failed. Please refresh and try again.');
    }
    const productId = await this.activeProductId(slug);
    const customerId = input.phone ? await findCustomerIdByPhone(db, input.phone) : null;
    const verified = await hasDeliveredPurchase(db, productId, {
      customerId,
      phones: input.phone ? [input.phone] : [],
    });
    await db.insert(reviews).values({
      productId,
      customerName: input.name,
      customerPhone: input.phone ?? null,
      customerId,
      city: input.city,
      rating: input.rating,
      comment: input.comment,
      isVerifiedPurchase: verified,
      status: 'pending',
      source: 'customer',
    });
    return { status: 'pending' };
  }

  /** Approved reviews only, newest first, with the average over all approved ones. */
  async listPublic(slug: string, query: PublicReviewsQuery): Promise<PublicReviewsResponse> {
    const productId = await this.activeProductId(slug);
    const approved = and(eq(reviews.productId, productId), eq(reviews.status, 'approved'));
    const [[stats], rows] = await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          average: sql<string | null>`round(avg(${reviews.rating}), 1)`,
        })
        .from(reviews)
        .where(approved),
      db
        .select()
        .from(reviews)
        .where(approved)
        .orderBy(desc(reviews.createdAt))
        .limit(query.limit)
        .offset((query.page - 1) * query.limit),
    ]);
    return {
      items: rows.map(toPublicReview),
      total: Number(stats?.total ?? 0),
      page: query.page,
      limit: query.limit,
      average: stats?.average == null ? null : Number(stats.average),
    };
  }

  /** Homepage strip: picked reviews that are still approved, in the admin's order. */
  async listFeatured(): Promise<PublicReview[]> {
    const [setting] = await db
      .select({ value: siteSettings.valueJson })
      .from(siteSettings)
      .where(eq(siteSettings.key, 'featured_reviews'))
      .limit(1);
    const parsed = FeaturedReviewsSettingsSchema.safeParse(setting?.value);
    const ids = parsed.success ? parsed.data.reviewIds : [];
    if (!ids.length) return [];
    const rows = await db
      .select()
      .from(reviews)
      .where(and(inArray(reviews.id, ids), eq(reviews.status, 'approved')));
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.flatMap((id) => {
      const row = byId.get(id);
      return row ? [toPublicReview(row)] : [];
    });
  }

  async listAdmin(query: AdminReviewQuery): Promise<AdminReviewsResponse> {
    const filters: SQL[] = [];
    if (query.status) filters.push(eq(reviews.status, query.status));
    if (query.productId) filters.push(eq(reviews.productId, query.productId));
    const author = aliasedTable(adminUsers, 'review_author');
    const rows = await db
      .select({
        review: reviews,
        productName: products.name,
        createdByName: author.fullName,
        total: sql<number>`count(*) over ()`,
      })
      .from(reviews)
      .innerJoin(products, eq(products.id, reviews.productId))
      .leftJoin(author, eq(author.id, reviews.createdBy))
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(reviews.createdAt))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit);
    return {
      items: rows.map((r) =>
        toAdminReview({ ...r.review, productName: r.productName, createdByName: r.createdByName }),
      ),
      total: rows.length ? Number(rows[0]?.total) : 0,
      page: query.page,
      limit: query.limit,
    };
  }

  /** Offline feedback typed in by an admin: needs a customer who ordered; approved and audit-logged. */
  async createManual(input: AdminReviewCreate, actor: Actor, ip: string): Promise<{ id: string }> {
    const created = await db.transaction(async (tx) => {
      const [customer] = await tx
        .select({ id: customers.id, fullName: customers.fullName, phone: customers.phone })
        .from(customers)
        .where(eq(customers.id, input.customerId))
        .limit(1);
      if (!customer) throw new BadRequestException('Pick an existing customer');
      // Only someone who actually ordered can have given us feedback.
      const [anyOrder] = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.customerId, customer.id), isNull(orders.deletedAt)))
        .limit(1);
      if (!anyOrder) throw new BadRequestException('This customer has no orders');
      const [product] = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.id, input.productId))
        .limit(1);
      if (!product) throw new BadRequestException('Pick an existing product');

      const phones = [customer.phone, ...(await customerPhoneList(tx, customer.id))];
      const verified = await hasDeliveredPurchase(tx, product.id, {
        customerId: customer.id,
        phones,
      });
      const [row] = await tx
        .insert(reviews)
        .values({
          productId: product.id,
          customerName: customer.fullName,
          customerPhone: customer.phone,
          customerId: customer.id,
          city: input.city,
          rating: input.rating,
          comment: input.comment,
          isVerifiedPurchase: verified,
          status: 'approved',
          source: 'admin',
          createdBy: actor.id,
        })
        .returning({ id: reviews.id });
      if (!row) throw new Error('Review insert returned no row');
      await tx.insert(auditLogs).values({
        adminId: actor.id,
        action: 'review.create',
        entity: 'reviews',
        entityId: row.id,
        diffJson: { productId: product.id, customerId: customer.id, rating: input.rating },
        ipAddress: ip.slice(0, 45),
      });
      return row;
    });
    this.revalidateStorefront();
    return created;
  }

  async setStatus(
    id: string,
    status: 'approved' | 'rejected',
    actor: Actor,
    ip: string,
  ): Promise<{ id: string; status: string }> {
    const result = await db.transaction(async (tx) => {
      const [before] = await tx
        .select({ status: reviews.status })
        .from(reviews)
        .where(eq(reviews.id, id))
        .limit(1);
      if (!before) throw notFound();
      await tx.update(reviews).set({ status }).where(eq(reviews.id, id));
      await tx.insert(auditLogs).values({
        adminId: actor.id,
        action: `review.${status === 'approved' ? 'approve' : 'reject'}`,
        entity: 'reviews',
        entityId: id,
        diffJson: { before: before.status, after: status },
        ipAddress: ip.slice(0, 45),
      });
      return { id, status };
    });
    this.revalidateStorefront();
    return result;
  }

  async remove(id: string, actor: Actor, ip: string): Promise<{ id: string }> {
    const result = await db.transaction(async (tx) => {
      const [gone] = await tx.delete(reviews).where(eq(reviews.id, id)).returning();
      if (!gone) throw notFound();
      await tx.insert(auditLogs).values({
        adminId: actor.id,
        action: 'review.delete',
        entity: 'reviews',
        entityId: id,
        diffJson: { before: toPublicReview(gone), status: gone.status, source: gone.source },
        ipAddress: ip.slice(0, 45),
      });
      return { id };
    });
    this.revalidateStorefront();
    return result;
  }

  /** Product pages cache reviews under the `reviews` tag; refresh them after moderation. */
  private revalidateStorefront(): void {
    const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:3000';
    const secret = process.env.REVALIDATE_SECRET || '';
    if (!secret) return;
    void fetch(`${storefrontUrl}/api/revalidate?tag=reviews`, {
      method: 'POST',
      headers: { 'x-revalidate-secret': secret },
    }).catch(() => this.logger.warn('Failed to dispatch storefront revalidation for tag: reviews'));
  }
}
