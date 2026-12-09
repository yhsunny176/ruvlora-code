import { describe, expect, it } from 'vitest';
import { SeoSettingsSchema } from '@ruvlora/shared';
import { DEFAULT_ROOT_METADATA, googleTagScripts, rootMetadata } from '@/lib/seo-settings';

const seo = SeoSettingsSchema.parse({
  titleTemplate: '%s | Ruvlora',
  defaultMetaTitle: 'Ruvlora Perfumes',
  defaultMetaDescription: 'Authentic perfumes.',
  ogImageUrl: 'https://media.example.com/og.webp',
  ga4MeasurementId: '',
  gtmContainerId: '',
  metaPixelId: '',
});

describe('rootMetadata', () => {
  it('keeps the built-in defaults when no SEO settings are saved', () => {
    expect(rootMetadata(undefined)).toBe(DEFAULT_ROOT_METADATA);
  });

  it('uses the saved title template, default title, description and OG image', () => {
    const metadata = rootMetadata(seo);
    expect(metadata.title).toEqual({ default: 'Ruvlora Perfumes', template: '%s | Ruvlora' });
    expect(metadata.description).toBe('Authentic perfumes.');
    expect(metadata.openGraph).toEqual({ images: ['https://media.example.com/og.webp'] });
    expect(metadata.icons).toEqual(DEFAULT_ROOT_METADATA.icons);
  });

  it('leaves Open Graph out without an image', () => {
    expect(rootMetadata({ ...seo, ogImageUrl: null }).openGraph).toBeUndefined();
  });
});

describe('googleTagScripts', () => {
  it('renders no script when both IDs are empty', () => {
    expect(googleTagScripts(seo)).toEqual([]);
    expect(googleTagScripts(undefined)).toEqual([]);
  });

  it('loads gtag.js for a GA4 ID and the container for a GTM ID', () => {
    const scripts = googleTagScripts({
      ...seo,
      ga4MeasurementId: 'G-ABC123XYZ',
      gtmContainerId: 'GTM-ABC1234',
    });
    expect(scripts.map((s) => s.id)).toEqual(['ga4-src', 'ga4-init', 'gtm-init']);
    expect(scripts[0]?.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ');
    expect(scripts[1]?.code).toContain("gtag('config','G-ABC123XYZ')");
    expect(scripts[2]?.code).toContain('GTM-ABC1234');
  });

  it('never emits an ID that fails the shared pattern', () => {
    const bad = { ...seo, ga4MeasurementId: "G-1');alert(1)//" };
    expect(googleTagScripts(bad)).toEqual([]);
  });
});
