import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { db } from '../../database';
import { siteSettings } from '../../database/schema';
import { FRAUD_CHECK_SETTINGS_KEY } from '../fraud-check/fraud-check.repository';

const optionalNonEmptyString = (regex: RegExp, message: string) =>
  z
    .union([z.string().trim().regex(regex, message), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val));

export const BrandingSettingsSchema = z.object({
  storeName: z.string().min(1).max(100).default('Ruvlora'),
  tagline: z.string().max(200).nullable().optional().default('Luxury Fragrances'),
  logoUrl: z.string().url().nullable().optional().default(null),
  faviconUrl: z.string().url().nullable().optional().default(null),
  supportPhone: z.string().max(30).nullable().optional().default(null),
  supportEmail: z.string().email().nullable().optional().default(null),
});

export const SeoSettingsSchema = z.object({
  titleTemplate: z.string().min(1).max(120).default('%s | Ruvlora'),
  defaultMetaTitle: z.string().min(1).max(160).default('Ruvlora — Luxury Perfumes & Fragrances'),
  defaultMetaDescription: z
    .string()
    .max(320)
    .default(
      'Discover authentic luxury perfumes and fragrances in Bangladesh with Cash on Delivery.',
    ),
});

export const TrackingSettingsSchema = z.object({
  ga4MeasurementId: optionalNonEmptyString(
    /^G-[A-Z0-9]{6,12}$/,
    'GA4 Measurement ID must match G-XXXXXXXX',
  ).default(null),
  metaPixelId: optionalNonEmptyString(/^\d{10,20}$/, 'Meta Pixel ID must be 10-20 digits').default(
    null,
  ),
  gtmContainerId: optionalNonEmptyString(
    /^GTM-[A-Z0-9]{5,10}$/,
    'GTM Container ID must match GTM-XXXXXXX',
  ).default(null),
});

export const UpsertSettingDtoSchema = z.object({
  value: z.record(z.string(), z.unknown()),
});
export type UpsertSettingDto = z.infer<typeof UpsertSettingDtoSchema>;

const KNOWN_SETTING_SCHEMAS: Record<string, z.ZodTypeAny> = {
  branding: BrandingSettingsSchema.partial(),
  seo: SeoSettingsSchema.partial(),
  tracking: TrackingSettingsSchema.partial(),
};

@Injectable()
export class SettingsService {
  /**
   * Returns public storefront configuration: branding, SEO title templates, and validated tracking IDs.
   */
  async getPublicSettings() {
    const rows = await db.select().from(siteSettings);
    const byKey = new Map<string, Record<string, unknown>>();

    for (const row of rows) {
      if (row.valueJson && typeof row.valueJson === 'object' && !Array.isArray(row.valueJson)) {
        byKey.set(row.key, row.valueJson as Record<string, unknown>);
      }
    }

    const branding = BrandingSettingsSchema.parse(byKey.get('branding') ?? {});
    const seo = SeoSettingsSchema.parse(byKey.get('seo') ?? {});
    const rawTracking = byKey.get('tracking') ?? {};

    const tracking = {
      ga4MeasurementId: this.parseTrackingField(
        TrackingSettingsSchema.shape.ga4MeasurementId,
        rawTracking.ga4MeasurementId,
      ),
      metaPixelId: this.parseTrackingField(
        TrackingSettingsSchema.shape.metaPixelId,
        rawTracking.metaPixelId,
      ),
      gtmContainerId: this.parseTrackingField(
        TrackingSettingsSchema.shape.gtmContainerId,
        rawTracking.gtmContainerId,
      ),
    };

    return { branding, seo, tracking };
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
   * Validates and upserts a site setting by key.
   */
  async upsertSetting(key: string, value: Record<string, unknown>, adminId: string) {
    const normalizedKey = key.trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,100}$/.test(normalizedKey)) {
      throw new BadRequestException('Invalid setting key format');
    }
    // Owner-only and audit-logged via PUT /admin/fraud-check/settings; managers must not bypass it.
    if (normalizedKey === FRAUD_CHECK_SETTINGS_KEY) {
      throw new ForbiddenException('Use the courier check settings to change this');
    }

    let validatedValue: Record<string, unknown> = value;
    const schema = KNOWN_SETTING_SCHEMAS[normalizedKey];

    if (schema) {
      const parsed = schema.safeParse(value);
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
      validatedValue = parsed.data as Record<string, unknown>;
    }

    const [saved] = await db
      .insert(siteSettings)
      .values({
        key: normalizedKey,
        valueJson: validatedValue,
        updatedBy: adminId,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          valueJson: validatedValue,
          updatedBy: adminId,
          updatedAt: new Date(),
        },
      })
      .returning();

    return saved;
  }

  private parseTrackingField(schema: z.ZodTypeAny, value: unknown): string | null {
    const result = schema.safeParse(value);
    return result.success ? (result.data as string | null) : null;
  }
}
