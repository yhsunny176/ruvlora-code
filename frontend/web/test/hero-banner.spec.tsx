import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  HERO_AUTOPLAY_INTERVAL_MS,
  HERO_BANNER_SLIDES,
  HERO_SWIPE_THRESHOLD_PX,
  HeroBanner,
  normalizeSlideIndex,
  resolveSwipeDirection,
  shouldAutoPlayHero,
} from '@/components/home/hero-banner';

describe('HeroBanner (banner-section.jpg carousel)', () => {
  it('renders an accessible carousel landmark with all three banner images and changing editorial copy', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    expect(HERO_BANNER_SLIDES).toHaveLength(3);
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Featured fragrance collections"');

    // Slide 1 assets & verbatim copy from ruvlora-design/banner-section.jpg
    expect(html).toContain('/banner/banner-ruvlora.webp');
    expect(html).toContain('The Real Signature');
    expect(html).toContain('Starts Here');
    expect(html).toContain('ICONIC SCENTS FROM LEADING HOUSES, GUARANTEED GENUINE.');
    expect(html).toContain('Shop Now');
    expect(html).toContain('href="/shop"');

    // Slide 2 assets & timeless fragrance copy
    expect(html).toContain('/banner/banner-02.webp');
    expect(html).toContain('A Scent That');
    expect(html).toContain('Speaks Before You');
    expect(html).toContain(
      'DISCOVER AUTHENTIC DESIGNER &amp; NICHE FRAGRANCES CURATED FOR EVERY MOMENT.',
    );
    expect(html).toContain('Explore New Arrivals');
    expect(html).toContain('href="/shop?sort=newest"');

    // Slide 3 assets & curated storefront copy
    expect(html).toContain('/banner/banner-03.webp');
    expect(html).toContain('Find Your Next');
    expect(html).toContain('Unforgettable Scent');
    expect(html).toContain(
      'TRUSTED FRAGRANCE HOUSES, GENUINE BOTTLES &amp; NATIONWIDE CASH ON DELIVERY.',
    );
    expect(html).toContain('Browse All Brands');
    expect(html).toContain('href="/shop?view=brands"');
  });

  it('uses Instrument Serif (font-serif) on banner headlines with a single h1 on Slide 0 and gold CTA styling', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    const h1Matches = html.match(/<h1\b/g) ?? [];
    const h2Matches = html.match(/<h2\b/g) ?? [];
    expect(h1Matches).toHaveLength(1);
    expect(h2Matches).toHaveLength(HERO_BANNER_SLIDES.length - 1);

    expect(html).toContain('font-serif text-[34px]');
    expect(html).toContain('min-[375px]:text-[40px]');
    expect(html).toContain('sm:text-[48px]');
    expect(html).toContain('md:text-[56px]');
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
    expect(html).toMatch(/src="\/banner\/banner-03\.webp"[^>]*loading="lazy"/);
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
    expect(normalizeSlideIndex(2, 3)).toBe(2);
    expect(normalizeSlideIndex(3, 3)).toBe(0);
    expect(normalizeSlideIndex(-1, 3)).toBe(2);

    // Swipe left -> next slide (+1), swipe right -> previous slide (-1)
    expect(resolveSwipeDirection(-HERO_SWIPE_THRESHOLD_PX - 10, 4)).toBe(1);
    expect(resolveSwipeDirection(HERO_SWIPE_THRESHOLD_PX + 10, -6)).toBe(-1);

    // Vertical scroll or short tap -> no slide change (0)
    expect(resolveSwipeDirection(-15, 80)).toBe(0);
    expect(resolveSwipeDirection(-70, 90)).toBe(0);
    expect(resolveSwipeDirection(20, 5)).toBe(0);
  });

  it('adapts hero height across mobile/tablet (380px-600px) and desktop (720px-800px) with unified gutter, typography, focal framing, and WCAG touch targets', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    // Unified storefront gutter, mobile top-to-bottom spacing & 80px desktop bottom inset
    expect(html).toContain(
      'flex-col justify-between px-3 pt-7 pb-[68px] min-[375px]:pt-8 sm:justify-end sm:px-6 sm:pt-8 sm:pb-[80px] md:px-8 lg:px-12 xl:px-20',
    );
    expect(html).toContain('mt-10 sm:mt-6 md:mt-8 lg:mt-10 xl:mt-[48px]');

    // Responsive height ramp (380px -> 410px -> 460px -> 520px -> 600px -> 720px xl -> 800px 1440px+)
    expect(html).toContain('h-[380px]');
    expect(html).toContain('min-[375px]:h-[410px]');
    expect(html).toContain('sm:h-[460px]');
    expect(html).toContain('md:h-[520px]');
    expect(html).toContain('lg:h-[600px]');
    expect(html).toContain('xl:h-[720px]');
    expect(html).toContain('min-[1440px]:h-[800px]');
    expect(html).toContain('absolute inset-0 flex h-full w-full will-change-transform');

    // Responsive typography scale & overflow safety
    expect(html).toContain('text-[34px]');
    expect(html).toContain('min-[375px]:text-[40px]');
    expect(html).toContain('sm:text-[48px]');
    expect(html).toContain('md:text-[56px]');
    expect(html).toContain('lg:text-[66px]');
    expect(html).toContain('xl:text-[76px]');
    expect(html).toContain('h-[44px]');
    expect(html).toContain('min-w-[124px]');
    expect(html).toContain('sm:h-[46px]');
    expect(html).toContain('md:h-[50px]');
    expect(html).toContain('lg:h-[54px]');
    expect(html).toContain('xl:h-[59px]');
    expect(html).toContain('xl:min-w-[173px]');
    expect(html).toContain('max-w-full');

    // Adaptive legibility scrim
    expect(html).toContain('from-[#17100B]/75');
    expect(html).toContain('sm:from-[#17100B]/50');
    expect(html).toContain('lg:from-[#17100B]/28');

    // WCAG 2.2 AA 44x44px touch targets & visible carousel keyboard focus outline
    expect(html).toContain('min-h-[44px] min-w-[44px]');
    expect(html).toContain('focus-visible:outline-2');

    // Responsive focal framing across both slides
    expect(html).toContain('object-[66%_58%]');
    expect(html).toContain('object-[70%_52%]');
    expect(html).toContain('lg:object-center');
  });

  it('auto-slides every 6 seconds by default and pauses when hovered, focused, dragging, hidden, or under reduced motion', () => {
    expect(HERO_AUTOPLAY_INTERVAL_MS).toBe(6000);

    // Active autoplay when multiple slides, positive interval, and not paused/reduced/hidden
    expect(shouldAutoPlayHero(3, HERO_AUTOPLAY_INTERVAL_MS, false, false, false)).toBe(true);

    // Pauses or disables appropriately
    expect(shouldAutoPlayHero(1, HERO_AUTOPLAY_INTERVAL_MS, false, false, false)).toBe(false);
    expect(shouldAutoPlayHero(3, 0, false, false, false)).toBe(false);
    expect(shouldAutoPlayHero(3, HERO_AUTOPLAY_INTERVAL_MS, true, false, false)).toBe(false);
    expect(shouldAutoPlayHero(3, HERO_AUTOPLAY_INTERVAL_MS, false, true, false)).toBe(false);
    expect(shouldAutoPlayHero(3, HERO_AUTOPLAY_INTERVAL_MS, false, false, true)).toBe(false);
  });
});
