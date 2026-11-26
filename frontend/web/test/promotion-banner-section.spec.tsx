import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROMOTION_BANNER_CTA_HREF,
  PROMOTION_BANNER_CTA_LABEL,
  PROMOTION_BANNER_DESCRIPTION,
  PROMOTION_BANNER_HEADING,
  PROMOTION_BANNER_IMAGE_ALT,
  PROMOTION_BANNER_IMAGE_SRC,
  PROMOTION_BANNER_ZOOM_FROM,
  PromotionBannerSection,
} from '@/components/home/promotion-banner-section';

describe('PromotionBannerSection (Section 12 — ruvlora-design/promotion-banner-section.jpg)', () => {
  it('defines exact copy, media asset, CTA route, and zoom-out scale constants', () => {
    expect(PROMOTION_BANNER_HEADING).toBe('Scent for Everyone');
    expect(PROMOTION_BANNER_DESCRIPTION).toBe(
      "Perfumes for him, for her and for everyone. Explore Middle Eastern, niche and designer fragrances, all 100% authentic and made to last. There's a note for every mood and every moment. Whether it's your daily signature or a scent for special occasions, you'll find it here. Delivered across Bangladesh.",
    );
    expect(PROMOTION_BANNER_CTA_LABEL).toBe('Shop Your Fragrance');
    expect(PROMOTION_BANNER_CTA_HREF).toBe('/shop');
    expect(PROMOTION_BANNER_IMAGE_SRC).toBe('/banner/couple-holding-perfumes.webp');
    expect(PROMOTION_BANNER_IMAGE_ALT).toBeTruthy();
    expect(PROMOTION_BANNER_ZOOM_FROM).toBe(1.08);
  });

  it('renders semantic section landmark, 1440px split banner grid, and bronze-umber panel surface', () => {
    const html = renderToStaticMarkup(<PromotionBannerSection />);

    expect(html).toContain('<section');
    expect(html).toContain('aria-label="Scent for Everyone promotion"');
    expect(html).toContain('data-promotion-banner-section="true"');
    expect(html).toContain('bg-[var(--color-surface-background)]');
    expect(html).toContain('py-[80px]');
    expect(html).toContain('overflow-hidden');
    expect(html).toContain('max-w-[1440px]');
    expect(html).toContain('px-20');
    expect(html).toContain('data-promo-banner="true"');
    expect(html).toContain('grid-cols-[845fr_435fr]');
    expect(html).toContain('bg-[var(--color-surface-promo)]');
  });

  it('renders left portrait slot, atmospheric veil, gold seam, masked heading words, and animated CTA underline', () => {
    const html = renderToStaticMarkup(<PromotionBannerSection />);
    const decodedHtml = html.replaceAll('&#x27;', "'");

    expect(html).toContain('data-promo-media-slot="true"');
    expect(html).toContain('data-promo-media-frame="true"');
    expect(html).toContain('z-20');
    expect(html).toContain('data-promo-image="true"');
    expect(html).toContain('data-promo-veil="true"');
    expect(html).toContain('src="/banner/couple-holding-perfumes.webp"');
    expect(html).toContain('object-cover');
    expect(html).toContain('object-[center_20%]');

    expect(html).toContain('data-promo-panel="true"');
    expect(html).toContain('z-10');
    expect(html).toContain('data-promo-seam="true"');
    expect((html.match(/data-promo-heading-word="true"/g) ?? []).length).toBe(3);
    expect(decodedHtml).toContain('Scent');
    expect(decodedHtml).toContain('for');
    expect(decodedHtml).toContain('Everyone');
    expect(decodedHtml).toContain(PROMOTION_BANNER_DESCRIPTION);
    expect(html).toContain('font-serif');
    expect(html).toContain('text-[44px]');

    expect(html).toContain('data-promo-cta="true"');
    expect(html).toContain('data-promo-cta-line="true"');
    expect(html).toContain('href="/shop"');
    expect(html).toContain(PROMOTION_BANNER_CTA_LABEL);
    expect(html).toContain('ease-[var(--ease-editorial)]');
    expect(html).toContain('motion-reduce:transition-none');
  });

  it('supports custom prop overrides cleanly', () => {
    const html = renderToStaticMarkup(
      <PromotionBannerSection
        heading="Signature Scents"
        description="Curated bottles delivered nationwide."
        ctaLabel="Explore Collection"
        ctaHref="/shop?sort=newest"
        imageSrc="/banner/banner-02.webp"
        imageAlt="Custom perfume campaign visual"
        ariaLabel="Featured fragrance campaign"
      />,
    );

    expect(html).toContain('aria-label="Featured fragrance campaign"');
    expect((html.match(/data-promo-heading-word="true"/g) ?? []).length).toBe(2);
    expect(html).toContain('Signature');
    expect(html).toContain('Scents');
    expect(html).toContain('Curated bottles delivered nationwide.');
    expect(html).toContain('Explore Collection');
    expect(html).toContain('href="/shop?sort=newest"');
    expect(html).toContain('src="/banner/banner-02.webp"');
    expect(html).toContain('alt="Custom perfume campaign visual"');
  });

  it('defines --color-surface-promo token and pure GPU-composited GSAP ScrollTrigger choreography', () => {
    const globalsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
    const componentSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/home/promotion-banner-section.tsx'),
      'utf8',
    );

    expect(globalsCss).toContain('--color-surface-promo: #4a320c;');
    expect(globalsCss).toContain('--color-promo-surface: var(--color-surface-promo);');

    expect(componentSource).toContain('useGSAP');
    expect(componentSource).toContain('ScrollTrigger');
    expect(componentSource).toContain('gsap.matchMedia');
    expect(componentSource).toContain('(prefers-reduced-motion: no-preference)');
    expect(componentSource).toContain('getFullBleedMetrics');
    expect(componentSource).toContain('scrub: 0.9');
    expect(componentSource).toContain('power2.inOut');
    expect(componentSource).toContain('yPercent: 115');
    expect(componentSource).toContain('scaleY: 0');
    expect(componentSource).toContain('scaleX: 0');
    expect(componentSource).toContain('invalidateOnRefresh: true');
    expect(componentSource).toContain('PROMOTION_BANNER_ZOOM_FROM');
    expect(componentSource).not.toMatch(/width:\s*\(\)\s*=>/);
    expect(componentSource).not.toMatch(/height:\s*\(\)\s*=>/);
  });
});
