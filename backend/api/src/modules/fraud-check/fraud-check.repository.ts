import { Injectable } from '@nestjs/common';
import { and, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { bdPhoneSpellings, type FraudCheckSettings } from '@ruvlora/shared';
import { db } from '../../database';
import {
  auditLogs,
  blockedEntities,
  orderFraudChecks,
  orders,
  siteSettings,
} from '../../database/schema';

/** `site_settings` key of the owner's risk thresholds. */
export const FRAUD_CHECK_SETTINGS_KEY = 'fraud_check';

export type FraudCheckRow = typeof orderFraudChecks.$inferSelect;

export type FraudCheckPatch = Partial<Omit<FraudCheckRow, 'orderId' | 'createdAt' | 'updatedAt'>>;

export interface FraudCheckOrder {
  id: string;
  phone: string;
  /** Moved to Trash (soft-deleted). */
  trashed: boolean;
  /** The phone is on the blocklist (any spelling). */
  blocked: boolean;
}

/** Database access for `order_fraud_checks`; the service holds the rules. */
@Injectable()
export class FraudCheckRepository {
  async findOrder(orderId: string): Promise<FraudCheckOrder | null> {
    const [order] = await db
      .select({ id: orders.id, phone: orders.customerPhone, deletedAt: orders.deletedAt })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    if (!order) return null;

    const [blocked] = await db
      .select({ id: blockedEntities.id })
      .from(blockedEntities)
      .where(
        and(
          eq(blockedEntities.type, 'phone'),
          inArray(blockedEntities.value, bdPhoneSpellings(order.phone)),
        ),
      )
      .limit(1);

    return {
      id: order.id,
      phone: order.phone,
      trashed: order.deletedAt !== null,
      blocked: !!blocked,
    };
  }

  /**
   * Takes the order's row for one run by setting it to `pending` in a single upsert, so two
   * concurrent runs cannot both call the provider. Returns the claimed row (attempts unchanged), or
   * null while another run holds it (`pending` and updated after `staleBefore`).
   */
  async claim(orderId: string, phone: string, staleBefore: Date): Promise<FraudCheckRow | null> {
    const [row] = await db
      .insert(orderFraudChecks)
      .values({ orderId, phone, status: 'pending' })
      .onConflictDoUpdate({
        target: orderFraudChecks.orderId,
        set: { status: 'pending', phone, updatedAt: sql`now()` },
        setWhere: sql`${orderFraudChecks.status} <> 'pending' or ${orderFraudChecks.updatedAt} < ${staleBefore}`,
      })
      .returning();
    return row ?? null;
  }

  /** The newest `done` check of another order for any of these phone spellings since `since`. */
  async findReusable(
    phones: string[],
    since: Date,
    excludeOrderId?: string,
  ): Promise<FraudCheckRow | null> {
    const [row] = await db
      .select()
      .from(orderFraudChecks)
      .where(
        and(
          inArray(orderFraudChecks.phone, phones),
          eq(orderFraudChecks.status, 'done'),
          gte(orderFraudChecks.checkedAt, since),
          excludeOrderId ? ne(orderFraudChecks.orderId, excludeOrderId) : undefined,
        ),
      )
      .orderBy(desc(orderFraudChecks.checkedAt))
      .limit(1);
    return row ?? null;
  }

  async save(orderId: string, patch: FraudCheckPatch): Promise<FraudCheckRow> {
    const [row] = await db
      .update(orderFraudChecks)
      .set({ ...patch, updatedAt: sql`now()` })
      .where(eq(orderFraudChecks.orderId, orderId))
      .returning();
    if (!row) throw new Error('Fraud check row missing');
    return row;
  }

  /** The stored thresholds as saved (unvalidated), or null when never saved. */
  async findSettings(): Promise<unknown> {
    const [row] = await db
      .select({ value: siteSettings.valueJson })
      .from(siteSettings)
      .where(eq(siteSettings.key, FRAUD_CHECK_SETTINGS_KEY))
      .limit(1);
    return row?.value ?? null;
  }

  /** Saves the thresholds and writes an audit row (old and new values) in one transaction. */
  async saveSettings(value: FraudCheckSettings, adminId: string, ipAddress: string): Promise<void> {
    await db.transaction(async (tx) => {
      const [before] = await tx
        .select({ value: siteSettings.valueJson })
        .from(siteSettings)
        .where(eq(siteSettings.key, FRAUD_CHECK_SETTINGS_KEY))
        .for('update');
      await tx
        .insert(siteSettings)
        .values({ key: FRAUD_CHECK_SETTINGS_KEY, valueJson: value, updatedBy: adminId })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { valueJson: value, updatedBy: adminId, updatedAt: new Date() },
        });
      await tx.insert(auditLogs).values({
        adminId,
        action: 'fraud_check.settings.update',
        entity: 'site_settings',
        diffJson: { key: FRAUD_CHECK_SETTINGS_KEY, before: before?.value ?? null, after: value },
        ipAddress: ipAddress.slice(0, 45),
      });
    });
  }

  async findByOrderIds(orderIds: string[]): Promise<FraudCheckRow[]> {
    if (orderIds.length === 0) return [];
    return db.select().from(orderFraudChecks).where(inArray(orderFraudChecks.orderId, orderIds));
  }
}
