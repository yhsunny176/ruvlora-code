import { z } from 'zod';

// A site path (not protocol-relative; browsers read `/\` as `//`) or an https:// link, so stored links can never run javascript:.
export const isSafeLink = (v: string): boolean => /^\/(?![/\\])/.test(v) || /^https:\/\//.test(v);

export const safeLinkSchema = z
  .string()
  .trim()
  .min(1, 'Link is required')
  .max(2048)
  .refine(isSafeLink, { message: 'Use a site path like /shop or an https:// link' });

const httpsUrl = z
  .string()
  .trim()
  .max(2048)
  .regex(/^https:\/\//, 'Use an https:// link');

const text = (max: number) => z.string().trim().min(1, 'Required').max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable();
const optionalId = (regex: RegExp, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || regex.test(v), { message })
    .transform((v) => (v === '' ? null : v))
    .nullable();

const isUnique = (values: string[]): boolean => new Set(values).size === values.length;

const navLinkSchema = z.object({ label: text(40), href: safeLinkSchema });

export const GeneralSettingsSchema = z.object({
  storeName: text(100),
  logoUrl: httpsUrl.nullable(),
  supportPhone: optionalText(30),
  supportEmail: z
    .string()
    .trim()
    .refine((v) => v === '' || z.email().safeParse(v).success, { message: 'Invalid email' })
    .transform((v) => (v === '' ? null : v))
    .nullable(),
  address: optionalText(300),
  invoiceAddress: optionalText(300),
});

export const SeoSettingsSchema = z.object({
  titleTemplate: text(120).refine((v) => v.includes('%s'), {
    message: 'Must contain %s where the page title goes',
  }),
  defaultMetaTitle: text(160),
  defaultMetaDescription: text(320),
  ogImageUrl: httpsUrl.nullable(),
  ga4MeasurementId: optionalId(/^G-[A-Z0-9]{6,12}$/, 'GA4 Measurement ID must match G-XXXXXXXX'),
  gtmContainerId: optionalId(/^GTM-[A-Z0-9]{5,10}$/, 'GTM Container ID must match GTM-XXXXXXX'),
  metaPixelId: optionalId(/^\d{10,20}$/, 'Meta Pixel ID must be 10-20 digits'),
});

export const SocialNetworkEnum = z.enum(['facebook', 'instagram', 'whatsapp', 'tiktok']);

export const FooterSettingsSchema = z.object({
  tagline: optionalText(300),
  phone: optionalText(30),
  addressLines: z.array(text(120)).max(3),
  socialLinks: z
    .array(z.object({ network: SocialNetworkEnum, url: httpsUrl }))
    .max(4)
    .refine((items) => isUnique(items.map((s) => s.network)), { message: 'Each network once' }),
  informationLinks: z.array(navLinkSchema).max(10),
  usefulLinks: z.array(navLinkSchema).max(10),
});

export const MenuSettingsSchema = z.object({
  items: z
    .array(
      z.object({
        id: z
          .string()
          .trim()
          .regex(/^[a-z0-9-]{1,40}$/, 'Use lowercase letters, numbers and dashes'),
        label: text(30),
        href: safeLinkSchema,
        visible: z.boolean(),
      }),
    )
    .max(10)
    .refine((items) => isUnique(items.map((i) => i.id)), {
      message: 'Menu item ids must be unique',
    }),
});

export const HeroBadgeIconEnum = z.enum(['source', 'delivery', 'brands', 'cod']);

export const HeroBadgesSettingsSchema = z.object({
  items: z
    .array(z.object({ icon: HeroBadgeIconEnum, title: text(40), text: text(120) }))
    .min(1, 'Add at least one badge')
    .max(4),
});

// The hero always renders first, so it is not part of the configurable list.
export const HomepageSectionIdEnum = z.enum([
  'brand_marquee',
  'best_selling',
  'seasonal',
  'text',
  'services',
  'men',
  'promotion',
  'women',
  'reviews',
]);

export const HomepageSettingsSchema = z.object({
  sections: z
    .array(z.object({ id: HomepageSectionIdEnum, title: optionalText(60), visible: z.boolean() }))
    .refine((items) => isUnique(items.map((s) => s.id)), { message: 'Each section once' }),
});

export const PopupPageEnum = z.enum(['home', 'shop', 'product', 'all']);
/** Shape of the popup artwork, width:height. */
export const PopupAspectRatioEnum = z.enum(['1:1', '4:5', '2:3', '3:2', '16:9']);

const popupSchema = z
  .object({
    id: z.uuid(),
    name: text(60),
    /** Artwork that carries the whole message; the storefront adds only a button. */
    imageUrl: httpsUrl.min(1, 'Image is required'),
    aspectRatio: PopupAspectRatioEnum.default('1:1'),
    ctaLabel: optionalText(30),
    ctaLink: safeLinkSchema.nullable(),
    pages: z.array(PopupPageEnum).min(1).max(4),
    trigger: z.discriminatedUnion('type', [
      z.object({ type: z.literal('delay'), seconds: z.int().min(1).max(120) }),
      z.object({ type: z.literal('scroll') }),
      z.object({ type: z.literal('exit_intent') }),
    ]),
    frequency: z.discriminatedUnion('type', [
      z.object({ type: z.literal('session') }),
      z.object({ type: z.literal('days'), days: z.int().min(1).max(365) }),
    ]),
    startsAt: z.iso.datetime({ offset: true }).nullable(),
    endsAt: z.iso.datetime({ offset: true }).nullable(),
    isActive: z.boolean(),
  })
  .refine((p) => !p.startsAt || !p.endsAt || new Date(p.endsAt) > new Date(p.startsAt), {
    message: 'End date must be after the start date',
    path: ['endsAt'],
  });

export const PopupsSettingsSchema = z.object({
  items: z
    .array(popupSchema)
    .max(10)
    .refine((items) => isUnique(items.map((p) => p.id)), { message: 'Popup ids must be unique' }),
});

export const FeaturedReviewsSettingsSchema = z.object({
  reviewIds: z.array(z.uuid()).max(6).refine(isUnique, { message: 'Each review once' }),
});

// Empty text hides that type's block on the product page.
const typeText = z.string().trim().max(400, 'At most 400 characters');
export const VariantTypesSettingsSchema = z.object({
  full_presentation: typeText,
  tester_unit: typeText,
  decant: typeText,
});

export const SITE_CONTENT_SCHEMAS = {
  general: GeneralSettingsSchema,
  seo: SeoSettingsSchema,
  footer: FooterSettingsSchema,
  menu: MenuSettingsSchema,
  hero_badges: HeroBadgesSettingsSchema,
  homepage: HomepageSettingsSchema,
  popups: PopupsSettingsSchema,
  featured_reviews: FeaturedReviewsSettingsSchema,
  variant_types: VariantTypesSettingsSchema,
} as const;

export type SiteContentKey = keyof typeof SITE_CONTENT_SCHEMAS;
export const SITE_CONTENT_KEYS = Object.keys(SITE_CONTENT_SCHEMAS) as SiteContentKey[];
/** Store identity and SEO/tracking are owner-only; the rest is content owner + manager can edit. */
export const OWNER_ONLY_SITE_CONTENT_KEYS: readonly SiteContentKey[] = ['general', 'seo'];
/** Keys `GET /settings/public` may return. Anything else in site_settings (e.g. fraud_check) stays admin-only. */
export const PUBLIC_SITE_CONTENT_KEYS: readonly SiteContentKey[] = SITE_CONTENT_KEYS;

export type SiteContent = { [K in SiteContentKey]: z.infer<(typeof SITE_CONTENT_SCHEMAS)[K]> };
export type PublicSiteContent = Partial<SiteContent>;
export type GeneralSettings = SiteContent['general'];
export type SeoSettings = SiteContent['seo'];
export type FooterSettings = SiteContent['footer'];
export type MenuSettings = SiteContent['menu'];
export type HeroBadgesSettings = SiteContent['hero_badges'];
export type HomepageSettings = SiteContent['homepage'];
export type PopupsSettings = SiteContent['popups'];
export type FeaturedReviewsSettings = SiteContent['featured_reviews'];
export type VariantTypesSettings = SiteContent['variant_types'];

/** Built-in footer: the storefront's fallback when none is saved, and the admin form's starting values. */
export const DEFAULT_FOOTER_SETTINGS: FooterSettings = {
  tagline:
    'Your Scent, Sourced From The World’s Best. Arabian, Designer & Niche Fragrances, 100% Authentic, Brought In From Authentic Sources To Your Doorstep In Bangladesh.',
  phone: '+8801751832763',
  addressLines: ['Bashundhara R/A, 1219', 'Dhaka, Bangladesh'],
  socialLinks: [
    { network: 'facebook', url: 'https://www.facebook.com/ruvlora' },
    { network: 'instagram', url: 'https://www.instagram.com/ruvlora' },
  ],
  informationLinks: [
    { label: 'Refund & Returns', href: '/refund-returns' },
    { label: 'Shipping Details', href: '/shipping-details' },
    { label: 'Cancellation Policy', href: '/cancellation-policy' },
    { label: 'Privacy Policy', href: '/privacy-policy' },
    { label: 'Terms & Conditions', href: '/terms-and-conditions' },
  ],
  usefulLinks: [
    { label: 'All Perfumes', href: '/shop' },
    { label: 'Brands', href: '/shop?view=brands' },
    { label: 'Men', href: '/shop?gender=male' },
    { label: 'Women', href: '/shop?gender=female' },
    { label: 'Sale', href: '/shop?sale=true' },
  ],
};

/** Built-in top nav: the storefront's fallback when none is saved, and the admin form's starting values. */
export const DEFAULT_MENU_SETTINGS: MenuSettings = {
  items: [
    { id: 'home', label: 'HOME', href: '/', visible: true },
    { id: 'all-perfumes', label: 'ALL PERFUMES', href: '/shop', visible: true },
    { id: 'new-arrivals', label: 'NEW ARRIVALS', href: '/shop?sort=newest', visible: true },
    // The `brands` id opens the Brands mega-menu, so it is never renamed.
    { id: 'brands', label: 'BRANDS', href: '/shop?view=brands', visible: true },
    { id: 'men', label: 'MEN', href: '/shop?gender=male', visible: true },
    { id: 'women', label: 'WOMEN', href: '/shop?gender=female', visible: true },
    { id: 'sale', label: 'SALE', href: '/shop?sale=true', visible: true },
  ],
};

/** Built-in Our Services badges: the storefront's fallback when none is saved, and the admin form's starting values. */
export const DEFAULT_HERO_BADGES_SETTINGS: HeroBadgesSettings = {
  items: [
    {
      icon: 'source',
      title: 'Straight From The Source',
      text: '100% Genuine Fragrances, From Trusted Suppliers.',
    },
    {
      icon: 'delivery',
      title: 'Delivered To Your Doorstep',
      text: 'Anywhere Across Bangladesh, All 64 Districts.',
    },
    {
      icon: 'brands',
      title: 'Top Brands, One Place',
      text: 'Designer, Niche & Arabian Perfumes In One Store.',
    },
    { icon: 'cod', title: 'Cash On Delivery', text: 'Pay When It Reaches You.' },
  ],
};

/** Built-in home order (after the hero): the storefront's fallback and the admin form's starting values. */
export const DEFAULT_HOMEPAGE_SETTINGS: HomepageSettings = {
  sections: HomepageSectionIdEnum.options.map((id) => ({ id, title: null, visible: true })),
};

/** Owner-confirmed standard type texts (2026-12-15): the storefront's fallback and the admin form's starting values. */
export const DEFAULT_VARIANT_TYPE_COPY: VariantTypesSettings = {
  full_presentation: 'Original sealed retail bottle in its box.',
  tester_unit:
    'The same original fragrance as the retail bottle, in a plain tester box. May come without a cap.',
  decant: 'Original fragrance hand-decanted from an authentic bottle into a travel atomizer.',
};
