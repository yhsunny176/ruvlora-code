import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import {
  OWNER_ONLY_SITE_CONTENT_KEYS,
  PUBLIC_SITE_CONTENT_KEYS,
  SITE_CONTENT_SCHEMAS,
  couponStatus,
  type PopupsSettings,
  type PublicSiteContent,
  type SiteContentKey,
} from '@ruvlora/shared';
import { eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../database';
import { auditLogs, coupons, siteSettings } from '../../database/schema';
import type { AuthenticatedUser } from '../auth/roles.decorator';
import { FRAUD_CHECK_SETTINGS_KEY } from '../fraud-check/fraud-check.repository';

export const UpsertSettingDtoSchema = z.object({
  value: z.record(z.string(), z.unknown()),
});
export type UpsertSettingDto = z.infer<typeof UpsertSettingDtoSchema>;

const isSiteContentKey = (key: string): key is SiteContentKey =>
  Object.prototype.hasOwnProperty.call(SITE_CONTENT_SCHEMAS, key);
const isPublicKey = (key: string): key is SiteContentKey =>
  (PUBLIC_SITE_CONTENT_KEYS as readonly string[]).includes(key);

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);

  /**
   * Public storefront content: only allow-listed keys, each re-validated. A stored value that no
   * longer parses is left out (the storefront then uses its built-in fallback) and logged.
   */
  async getPublicSettings(): Promise<PublicSiteContent> {
    const rows = await db
      .select({ key: siteSettings.key, valueJson: siteSettings.valueJson })
      .from(siteSettings)
      .where(inArray(siteSettings.key, [...PUBLIC_SITE_CONTENT_KEYS]));

    const content: Record<string, unknown> = {};
    for (const row of rows) {
      if (!isPublicKey(row.key)) continue;
      const parsed = SITE_CONTENT_SCHEMAS[row.key].safeParse(row.valueJson);
      if (parsed.success) content[row.key] = parsed.data;
      else this.logger.warn(`Stored "${row.key}" setting is invalid; omitted from public settings`);
    }
    return content as PublicSiteContent;
  }

  /**
   * Returns all raw site settings rows alongside resolved public settings for admin.
   */
  async getAllSettings() {
    const rows = await db.select().from(siteSettings);
    return {
      public: await this.getPublicSettings(),
      entries: rows,
    };
  }

  /**
   * Validates a whole setting value against its key's schema, saves it and writes an audit row
   * (actor, before/after, IP) in the same transaction.
   */
  async upsertSetting(
    key: string,
    value: Record<string, unknown>,
    actor: Pick<AuthenticatedUser, 'id' | 'role'>,
    ipAddress: string,
  ) {
    const normalizedKey = key.trim().toLowerCase();
    // Owner-only and audit-logged via PUT /admin/fraud-check/settings; managers must not bypass it.
    if (normalizedKey === FRAUD_CHECK_SETTINGS_KEY) {
      throw new ForbiddenException('Use the courier check settings to change this');
    }
    if (!isSiteContentKey(normalizedKey)) {
      throw new BadRequestException('Unknown setting key');
    }
    if (OWNER_ONLY_SITE_CONTENT_KEYS.includes(normalizedKey) && actor.role !== 'owner') {
      throw new ForbiddenException('Only the owner can change these settings');
    }

    const parsed = SITE_CONTENT_SCHEMAS[normalizedKey].safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: `Invalid ${normalizedKey} settings`,
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }
    const after = parsed.data;
    if (normalizedKey === 'popups') await this.assertPopupCoupons(after as PopupsSettings);

    const saved = await db.transaction(async (tx) => {
      const [before] = await tx
        .select({ value: siteSettings.valueJson })
        .from(siteSettings)
        .where(eq(siteSettings.key, normalizedKey))
        .for('update');
      const [saved] = await tx
        .insert(siteSettings)
        .values({ key: normalizedKey, valueJson: after, updatedBy: actor.id })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { valueJson: after, updatedBy: actor.id, updatedAt: new Date() },
        })
        .returning();
      await tx.insert(auditLogs).values({
        adminId: actor.id,
        action: 'settings.update',
        entity: 'site_settings',
        entityId: saved?.id ?? null,
        diffJson: { key: normalizedKey, before: before?.value ?? null, after },
        ipAddress: ipAddress.slice(0, 45),
      });
      return saved;
    });
    this.revalidateStorefront();
    return saved;
  }

  /** A popup may only advertise a coupon that exists and is still usable (scheduled is fine). */
  private async assertPopupCoupons(popups: PopupsSettings): Promise<void> {
    const codes = [...new Set(popups.items.flatMap((p) => (p.couponCode ? [p.couponCode] : [])))];
    if (codes.length === 0) return;
    const rows = await db.select().from(coupons).where(inArray(coupons.code, codes));
    const now = new Date();
    const usable = new Set(
      rows
        .filter((row) => ['active', 'scheduled'].includes(couponStatus(row, now)))
        .map((row) => row.code),
    );
    const errors = popups.items.flatMap((p, i) =>
      p.couponCode && !usable.has(p.couponCode)
        ? [{ field: `items.${i}.couponCode`, message: 'No active coupon with this code' }]
        : [],
    );
    if (errors.length > 0) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Invalid popups settings',
        errors,
      });
    }
  }

  /** Fire-and-forget, like banners: the storefront refetches site content on its next request. */
  private revalidateStorefront(): void {
    const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:3000';
    const secret = process.env.REVALIDATE_SECRET || '';
    if (!secret) return;
    void fetch(`${storefrontUrl}/api/revalidate?tag=site-settings`, {
      method: 'POST',
      headers: { 'x-revalidate-secret': secret },
    }).catch(() =>
      this.logger.warn('Failed to dispatch storefront revalidation for tag: site-settings'),
    );
  }
}
