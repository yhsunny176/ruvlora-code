import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  HERO_BANNER_SLIDES,
  HERO_SWIPE_THRESHOLD_PX,
  HeroBanner,
  normalizeSlideIndex,
  resolveSwipeDirection,
} from '@/components/home/hero-banner';

describe('HeroBanner (banner-section.jpg carousel)', () => {
  it('renders an accessible carousel landmark with both banner images and changing editorial copy', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Featured fragrance collections"');

    // Slide 1 assets & verbatim copy from ruvlora-design/banner-section.jpg
    expect(html).toContain('/banner/banner-ruvlora.webp');
    expect(html).toContain('The Real Signature');
    expect(html).toContain('Starts Here');
    expect(html).toContain('ICONIC SCENTS FROM LEADING HOUSES, GUARANTEED GENUINE.');
    expect(html).toContain('Shop Now');
    expect(html).toContain('href="/shop"');

    // Slide 2 assets & changing editorial copy
    expect(html).toContain('/banner/banner-02.webp');
    expect(html).toContain('Crafted For Nights');
    expect(html).toContain('That Linger');
    expect(html).toContain(
      'BOLD AMBER, SPICED VANILLA &amp; OUD ORIGINALS DELIVERED ACROSS BANGLADESH.',
    );
    expect(html).toContain('Explore New Arrivals');
    expect(html).toContain('href="/shop?sort=newest"');
  });

  it('uses Instrument Serif (font-serif) on banner headlines with a single h1 on Slide 0 and gold CTA styling', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    const h1Matches = html.match(/<h1\b/g) ?? [];
    const h2Matches = html.match(/<h2\b/g) ?? [];
    expect(h1Matches).toHaveLength(1);
    expect(h2Matches).toHaveLength(HERO_BANNER_SLIDES.length - 1);

    expect(html).toContain('font-serif text-[28px]');
    expect(html).toContain('min-[375px]:text-[32px]');
    expect(html).toContain('sm:text-[42px]');
    expect(html).toContain('md:text-[52px]');
    expect(html).toContain('lg:text-[66px]');
    expect(html).toContain('xl:text-[76px]');
    expect(html).toContain('bg-[var(--color-accent-gold)]');
  });

  it('configures LCP-priority attributes on Slide 0 image and lazy loading on subsequent slides', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    expect(html).toMatch(/src="\/banner\/banner-ruvlora\.webp"[^>]*loading="eager"/);
    expect(html).toMatch(/src="\/banner\/banner-ruvlora\.webp"[^>]*fetch(?:P|p)riority="high"/);
    expect(html).toMatch(/src="\/banner\/banner-ruvlora\.webp"[^>]*width="2752" height="1536"/);
    expect(html).toMatch(/src="\/banner\/banner-ruvlora\.webp"[^>]*draggable="false"/);
    expect(html).not.toMatch(/<img[^>]*src="\/banner\/banner-ruvlora\.webp"[^>]*opacity-0/);

    expect(html).toMatch(/src="\/banner\/banner-02\.webp"[^>]*loading="lazy"/);
  });

  it('renders desktop prev/next buttons hidden by default until hovered or focused, plus swipe and tablist controls', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    expect(html).toContain('touch-pan-y');
    expect(html).toContain('data-carousel-control="prev"');
    expect(html).toContain('data-carousel-control="next"');
    expect(html).toContain('aria-label="Previous banner slide"');
    expect(html).toContain('aria-label="Next banner slide"');

    // Hidden by default on desktop, hidden on mobile, revealed on banner hover/focus
    expect(html).toContain('opacity-0');
    expect(html).toContain('pointer-events-none');
    expect(html).toContain('group-hover:opacity-100');
    expect(html).toContain('group-hover:pointer-events-auto');
    expect(html).toContain('focus-visible:opacity-100');
    expect(html).toContain('md:inline-flex');

    expect(html).toContain('role="tablist"');
    const tabMatches = html.match(/role="tab"/g) ?? [];
    expect(tabMatches).toHaveLength(HERO_BANNER_SLIDES.length);
    expect(html).toContain('aria-live="polite"');
  });

  it('wraps slide indices and resolves horizontal swipe gestures without interfering with vertical scroll', () => {
    expect(normalizeSlideIndex(0, 2)).toBe(0);
    expect(normalizeSlideIndex(1, 2)).toBe(1);
    expect(normalizeSlideIndex(2, 2)).toBe(0);
    expect(normalizeSlideIndex(-1, 2)).toBe(1);
    expect(normalizeSlideIndex(3, 0)).toBe(0);

    // Swipe left -> next slide (+1), swipe right -> previous slide (-1)
    expect(resolveSwipeDirection(-HERO_SWIPE_THRESHOLD_PX - 10, 4)).toBe(1);
    expect(resolveSwipeDirection(HERO_SWIPE_THRESHOLD_PX + 10, -6)).toBe(-1);

    // Vertical scroll or short tap -> no slide change (0)
    expect(resolveSwipeDirection(-15, 80)).toBe(0);
    expect(resolveSwipeDirection(-70, 90)).toBe(0);
    expect(resolveSwipeDirection(20, 5)).toBe(0);
  });

  it('adapts hero height to 16:9 proportions up to 640px desktop with unified gutter, typography, focal framing, and WCAG touch targets', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    // Unified storefront gutter & compact bottom clearance
    expect(html).toContain(
      'px-3 pt-4 pb-11 sm:px-6 sm:pt-6 sm:pb-12 md:px-8 lg:px-12 xl:justify-start xl:px-20 xl:pt-[204px] xl:pb-0',
    );

    // Responsive 16:9 height scale capping at 640px desktop & full-bleed track
    expect(html).toContain('h-[270px]');
    expect(html).toContain('min-[375px]:h-[300px]');
    expect(html).toContain('min-[480px]:h-[330px]');
    expect(html).toContain('sm:aspect-[16/9]');
    expect(html).toContain('sm:h-auto');
    expect(html).toContain('sm:max-h-[640px]');
    expect(html).toContain('xl:aspect-auto');
    expect(html).toContain('xl:h-[640px]');
    expect(html).toContain('absolute inset-0 flex h-full w-full will-change-transform');

    // Responsive typography scale & overflow safety
    expect(html).toContain('text-[28px]');
    expect(html).toContain('min-[375px]:text-[32px]');
    expect(html).toContain('sm:text-[42px]');
    expect(html).toContain('md:text-[52px]');
    expect(html).toContain('lg:text-[66px]');
    expect(html).toContain('xl:text-[76px]');
    expect(html).toContain('h-[44px]');
    expect(html).toContain('max-w-full');

    // Adaptive legibility scrim
    expect(html).toContain('from-[#17100B]/70');
    expect(html).toContain('sm:from-[#17100B]/35');
    expect(html).toContain('xl:from-[#17100B]/25');

    // WCAG 2.2 AA 44x44px touch targets & visible carousel keyboard focus outline
    expect(html).toContain('min-h-[44px] min-w-[44px]');
    expect(html).toContain('focus-visible:outline-2');

    // Responsive 16:9 focal framing across both slides
    expect(html).toContain('sm:object-center');
    expect(html).toContain('object-[64%_55%]');
    expect(html).toContain('xl:object-[center_72%]');
    expect(html).toContain('object-[68%_50%]');
    expect(html).toContain('xl:object-[center_58%]');
  });
});
