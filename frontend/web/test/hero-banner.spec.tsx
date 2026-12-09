import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  HERO_AUTOPLAY_INTERVAL_MS,
  HERO_BANNER_SLIDES,
  HERO_SWIPE_THRESHOLD_PX,
  HeroBanner,
  bannerSrcSet,
  normalizeSlideIndex,
  resolveSwipeDirection,
  shouldAutoPlayHero,
} from '@/components/home/hero-banner';

describe('HeroBanner (banner-section.jpg carousel)', () => {
  it('renders an accessible carousel landmark with desktop and mobile banner images and CTA buttons without visible text overlay', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    expect(HERO_BANNER_SLIDES).toHaveLength(3);
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Featured fragrance collections"');

    // Slide 1 desktop & mobile artwork + CTA
    expect(html).toContain('/banner/ruvlora-banner.webp');
    expect(html).toContain(
      'media="(max-width: 639px)" srcSet="/banner/ruvlora-banner-mobile.webp"',
    );
    expect(html).toContain('Shop Now');
    expect(html).toContain('href="/shop"');

    // Slide 2 desktop & mobile artwork + CTA
    expect(html).toContain('/banner/banner-02.webp');
    expect(html).toContain('media="(max-width: 639px)" srcSet="/banner/banner-02-mobile.webp"');
    expect(html).toContain('Explore New Arrivals');
    expect(html).toContain('href="/shop?sort=newest"');

    // Slide 3 desktop & mobile artwork + CTA
    expect(html).toContain('/banner/banner-03.webp');
    expect(html).toContain('media="(max-width: 639px)" srcSet="/banner/banner-03-mobile.webp"');
    expect(html).toContain('Browse All Brands');
    expect(html).toContain('href="/shop?view=brands"');
  });

  it('keeps only a single sr-only h1 with zero visible slide headings or subtitles and preserves gold CTA styling', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    const h1Matches = html.match(/<h1\b[^>]*>/g) ?? [];
    const h2Matches = html.match(/<h2\b/g) ?? [];
    expect(h1Matches).toHaveLength(1);
    expect(h1Matches[0]).toContain('class="sr-only"');
    expect(h2Matches).toHaveLength(0);

    // Only the aria-live announcement uses a <p> element
    const pMatches = html.match(/<p\b[^>]*>/g) ?? [];
    expect(pMatches).toHaveLength(1);
    expect(pMatches[0]).toContain('aria-live="polite"');
    expect(html).toContain('bg-accent-gold');
  });

  it('configures LCP-priority attributes on Slide 0 image and lazy loading on subsequent slides', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    expect(html).toMatch(
      /srcSet="\/banner\/ruvlora-banner-mobile\.webp"[^>]*width="1792" height="2400"/,
    );
    expect(html).toMatch(/src="\/banner\/ruvlora-banner\.webp"[^>]*loading="eager"/);
    expect(html).toMatch(/src="\/banner\/ruvlora-banner\.webp"[^>]*fetch(?:P|p)riority="high"/);
    expect(html).toMatch(/src="\/banner\/ruvlora-banner\.webp"[^>]*width="1920" height="720"/);
    expect(html).toMatch(/src="\/banner\/ruvlora-banner\.webp"[^>]*draggable="false"/);
    expect(html).not.toMatch(/<img[^>]*src="\/banner\/ruvlora-banner\.webp"[^>]*opacity-0/);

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

  it('adapts hero aspect ratio across mobile portrait (1792x2400) and desktop landscape (1920x720) banners with bottom-centered mobile CTA, bottom-left desktop CTA, and WCAG touch targets', () => {
    const html = renderToStaticMarkup(<HeroBanner />);

    // Percentage-anchored sm+ CTA aligned with baked-in banner copy & centered bottom mobile CTA
    expect(html).toContain(
      'absolute bottom-[56px] left-1/2 z-10 -translate-x-1/2 sm:top-[71%] sm:bottom-auto sm:left-[16%] sm:translate-x-0',
    );

    // Proportional aspect scaling: mobile portrait (1792/2400) -> sm+ desktop landscape (1920/720)
    expect(html).toContain('aspect-[1792/2400]');
    expect(html).toContain('max-h-[640px]');
    expect(html).toContain('sm:aspect-[1920/720]');
    expect(html).toContain('sm:max-h-none');
    expect(html).toContain('absolute inset-0 flex h-full w-full will-change-transform');

    // Mobile WCAG CTA & fluid sm+ clamp scaling
    expect(html).toContain('h-[44px]');
    expect(html).toContain('min-w-[124px]');
    expect(html).toContain('whitespace-nowrap');
    expect(html).toContain('sm:h-[clamp(34px,3.1vw,59px)]');
    expect(html).toContain('sm:min-w-[clamp(112px,9vw,173px)]');
    expect(html).toContain('sm:px-[clamp(18px,2.1vw,40px)]');
    expect(html).toContain('sm:text-[clamp(12px,0.94vw,18px)]');
    expect(html).toContain('max-w-full');

    // WCAG 2.2 AA 44x44px touch targets & visible carousel keyboard focus outline
    expect(html).toContain('min-h-[44px] min-w-[44px]');
    expect(html).toContain('focus-visible:outline-2');

    // Centered artwork framing
    expect(html).toContain('object-cover object-center');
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

describe('bannerSrcSet', () => {
  const base = 'https://media.example.com/banners/abc';

  it('lists the R2 thumb/card/full copies so phones download a smaller file', () => {
    expect(bannerSrcSet(`${base}-full.webp`)).toBe(
      `${base}-thumb.webp 640w, ${base}-card.webp 1280w, ${base}-full.webp 2560w`,
    );
  });

  it('keeps a single URL when the image is not an R2 upload', () => {
    expect(bannerSrcSet('/banner/ruvlora-banner.webp')).toBe('/banner/ruvlora-banner.webp');
  });

  it('serves srcset + sizes on the hero image for uploaded banners', () => {
    const html = renderToStaticMarkup(
      <HeroBanner
        slides={[
          {
            ...HERO_BANNER_SLIDES[0]!,
            imageSrc: `${base}-full.webp`,
            mobileImageSrc: `${base}-full.webp`,
          },
        ]}
      />,
    );
    expect(html).toContain(`srcSet="${base}-thumb.webp 640w`);
    expect(html).toContain('sizes="100vw"');
  });
});
