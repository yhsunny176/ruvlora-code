import { SeoSettingsSchema, type SeoSettings } from '@ruvlora/shared';
import type { Metadata } from 'next';

export const DEFAULT_ROOT_METADATA: Metadata = {
  title: {
    default: 'Ruvlora — Authentic Perfumes at Affordable Prices',
    template: '%s — Ruvlora',
  },
  description:
    'Discover authentic designer, niche, and artisanal perfumes in Bangladesh. Cash on Delivery (BDT) across all 64 districts.',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
    shortcut: ['/favicon.svg'],
  },
};

/** Root metadata from Settings > SEO; built-in defaults until the owner saves it. */
export function rootMetadata(seo: SeoSettings | undefined): Metadata {
  if (!seo) return DEFAULT_ROOT_METADATA;
  return {
    ...DEFAULT_ROOT_METADATA,
    title: { default: seo.defaultMetaTitle, template: seo.titleTemplate },
    description: seo.defaultMetaDescription,
    openGraph: seo.ogImageUrl ? { images: [seo.ogImageUrl] } : undefined,
  };
}

export interface TagScript {
  id: string;
  src?: string;
  code?: string;
}

// IDs go into inline script, so re-check them against the shared pattern even though callers parse.
const validId = (field: 'ga4MeasurementId' | 'gtmContainerId', value: string | null | undefined) =>
  value && SeoSettingsSchema.shape[field].safeParse(value).success ? value : null;

/** Google tag scripts for the saved GA4 / GTM IDs; an empty ID adds nothing. */
export function googleTagScripts(seo: SeoSettings | undefined): TagScript[] {
  const ga4 = validId('ga4MeasurementId', seo?.ga4MeasurementId);
  const gtm = validId('gtmContainerId', seo?.gtmContainerId);
  const scripts: TagScript[] = [];
  if (ga4) {
    scripts.push(
      { id: 'ga4-src', src: `https://www.googletagmanager.com/gtag/js?id=${ga4}` },
      {
        id: 'ga4-init',
        code: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}');`,
      },
    );
  }
  if (gtm) {
    scripts.push({
      id: 'gtm-init',
      code: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`,
    });
  }
  return scripts;
}
