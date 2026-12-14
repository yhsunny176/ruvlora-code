import { z } from 'zod';
import { isSafeLink } from './site-content';

/** Where a banner shows on the storefront. */
export const BannerLocationEnum = z.enum(['hero', 'promotion']);

/** What the admin list shows for a banner right now. */
export const BannerStatusEnum = z.enum(['live', 'scheduled', 'expired', 'inactive']);

const nullableDate = z.iso.datetime({ offset: true }).nullable();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable();
const imageUrl = z.string().trim().min(1, 'Image is required').max(2048);
// Site paths or https only, so a banner can never carry a javascript: link.
const linkUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === '' || isSafeLink(v), {
    message: 'Use a site path like /shop or an https:// link',
  })
  .transform((v) => (v === '' ? null : v))
  .nullable();

const bannerFields = {
  title: z.string().trim().min(1, 'Title is required').max(255),
  subtitle: optionalText(255),
  linkUrl,
  buttonText: optionalText(50),
  desktopImageUrl: imageUrl,
  mobileImageUrl: imageUrl.nullable(),
  displayLocation: BannerLocationEnum,
  isActive: z.boolean(),
  validFrom: nullableDate,
  validUntil: nullableDate,
};

type BannerDates = {
  validFrom?: string | null | undefined;
  validUntil?: string | null | undefined;
};

/** Also re-checked by the API after merging an update with the stored row. */
export function checkBannerDates(value: BannerDates, ctx: z.RefinementCtx): void {
  if (
    value.validFrom &&
    value.validUntil &&
    Date.parse(value.validFrom) >= Date.parse(value.validUntil)
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['validUntil'],
      message: 'End date must be after the start date',
    });
  }
}

export const AdminBannerCreateSchema = z
  .object({
    ...bannerFields,
    subtitle: bannerFields.subtitle.default(null),
    linkUrl: bannerFields.linkUrl.default(null),
    buttonText: bannerFields.buttonText.default(null),
    mobileImageUrl: bannerFields.mobileImageUrl.default(null),
    displayLocation: bannerFields.displayLocation.default('hero'),
    isActive: bannerFields.isActive.default(true),
    validFrom: bannerFields.validFrom.default(null),
    validUntil: bannerFields.validUntil.default(null),
  })
  .superRefine(checkBannerDates);

export const AdminBannerUpdateSchema = z
  .object(bannerFields)
  .partial()
  .superRefine(checkBannerDates)
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const AdminBannerActiveSchema = z.object({ isActive: z.boolean() });

/** The full new order of one location; every banner there must be listed exactly once. */
export const AdminBannerReorderSchema = z.object({
  displayLocation: BannerLocationEnum,
  ids: z
    .array(z.string().uuid())
    .min(1)
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Duplicate banner ids' }),
});

export const AdminBannerSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  subtitle: z.string().nullable(),
  linkUrl: z.string().nullable(),
  buttonText: z.string().nullable(),
  desktopImageUrl: z.string(),
  mobileImageUrl: z.string().nullable(),
  displayLocation: z.string(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
  validFrom: z.string().nullable(),
  validUntil: z.string().nullable(),
  status: BannerStatusEnum,
});

export const AdminBannerListSchema = z.object({ items: z.array(AdminBannerSchema) });

export type BannerLocation = z.infer<typeof BannerLocationEnum>;
export type BannerStatus = z.infer<typeof BannerStatusEnum>;
export type AdminBannerCreate = z.infer<typeof AdminBannerCreateSchema>;
export type AdminBannerUpdate = z.infer<typeof AdminBannerUpdateSchema>;
export type AdminBannerActive = z.infer<typeof AdminBannerActiveSchema>;
export type AdminBannerReorder = z.infer<typeof AdminBannerReorderSchema>;
export type AdminBanner = z.infer<typeof AdminBannerSchema>;
export type AdminBannerList = z.infer<typeof AdminBannerListSchema>;

/** Storefront query: live banners for one slot. */
export const PublicBannerQuerySchema = z.object({ location: BannerLocationEnum.default('hero') });

/** A live banner as the storefront gets it; altText comes from the image's media gallery entry. */
export const PublicBannerSchema = z.object({
  id: z.string(),
  title: z.string(),
  linkUrl: z.string().nullable(),
  buttonText: z.string().nullable(),
  desktopImageUrl: z.string(),
  mobileImageUrl: z.string().nullable(),
  altText: z.string().nullable(),
});

export type PublicBannerQuery = z.infer<typeof PublicBannerQuerySchema>;
export type PublicBanner = z.infer<typeof PublicBannerSchema>;
