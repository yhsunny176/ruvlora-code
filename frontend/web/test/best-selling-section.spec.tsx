import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import {
  BestSellingSection,
  CONCAVE_CAROUSEL_CONFIG,
  cardCurveView,
  computeConcaveCardTransform,
  concaveCardInitialStyle,
  normalizeCarouselIndex,
  wrapSignedOffset,
} from '@/components/home/best-selling-section';
import { BEST_SELLING_PRODUCTS } from './fixtures/home-products';

describe('BestSellingSection concave carousel math', () => {
  it('normalizes out-of-range indices cyclically', () => {
    expect(normalizeCarouselIndex(0, 8)).toBe(0);
    expect(normalizeCarouselIndex(8, 8)).toBe(0);
    expect(normalizeCarouselIndex(-1, 8)).toBe(7);
    expect(normalizeCarouselIndex(-9, 8)).toBe(7);
    expect(normalizeCarouselIndex(3, 0)).toBe(0);
  });

  it('computes shortest signed cyclic offsets in [-count / 2, count / 2)', () => {
    expect(wrapSignedOffset(0, 0, 8)).toBe(0);
    expect(wrapSignedOffset(1, 0, 8)).toBe(1);
    expect(wrapSignedOffset(7, 0, 8)).toBe(-1);
    expect(wrapSignedOffset(6, 0, 8)).toBe(-2);
    expect(wrapSignedOffset(0, 7, 8)).toBe(1);
    expect(wrapSignedOffset(4, 0, 8)).toBe(-4);
    expect(wrapSignedOffset(2, 0, 0)).toBe(0);
  });

  it('produces symmetric concave gallery-wall transforms and fades outer cards', () => {
    const center = computeConcaveCardTransform(0);
    expect(center.x).toBe(0);
    expect(center.z).toBe(0);
    expect(center.rotationY).toBe(0);
    expect(center.scale).toBe(1);
    expect(center.opacity).toBe(1);
    expect(center.isVisible).toBe(true);

    const left = computeConcaveCardTransform(-1);
    const right = computeConcaveCardTransform(1);
    expect(left.x).toBeLessThan(0);
    expect(right.x).toBeGreaterThan(0);
    expect(left.x).toBeCloseTo(-right.x, 5);
    expect(left.z).toBeGreaterThan(0);
    expect(left.z).toBeCloseTo(right.z, 5);
    expect(left.rotationY).toBeGreaterThan(0);
    expect(right.rotationY).toBeLessThan(0);
    expect(left.rotationY).toBeCloseTo(-right.rotationY, 5);

    const fading = computeConcaveCardTransform(2.35);
    expect(fading.opacity).toBeGreaterThan(0);
    expect(fading.opacity).toBeLessThan(1);
    expect(fading.isVisible).toBe(true);

    const hidden = computeConcaveCardTransform(CONCAVE_CAROUSEL_CONFIG.maxVisibleOffset + 0.2);
    expect(hidden.opacity).toBe(0);
    expect(hidden.isVisible).toBe(false);
  });
});

describe('cardCurveView (bent card images)', () => {
  const W = CONCAVE_CAROUSEL_CONFIG.cardWidthPx;
  const P = CONCAVE_CAROUSEL_CONFIG.perspectivePx;

  it('puts the centre card eye at the stage camera', () => {
    const view = cardCurveView(computeConcaveCardTransform(0), W, 470, 516);
    expect(view.perspectivePx).toBeCloseTo(P);
    expect(view.originXPx).toBeCloseTo(W / 2);
    expect(view.originYPx).toBeCloseTo(258);
  });

  it.each([-1.3, 0.6, 2.2])('maps back to the stage camera at offset %s', (offset) => {
    const t = computeConcaveCardTransform(offset);
    const view = cardCurveView(t, W, 470, 516);
    // Card space -> stage space: scale, rotateY, translate (relative to the card centre).
    const lx = (view.originXPx - W / 2) * t.scale;
    const lz = view.perspectivePx * t.scale;
    const a = (t.rotationY * Math.PI) / 180;
    expect(lx * Math.cos(a) + lz * Math.sin(a) + t.x).toBeCloseTo(0);
    expect(-lx * Math.sin(a) + lz * Math.cos(a) + t.z).toBeCloseTo(P);
    expect((view.originYPx - 235) * t.scale).toBeCloseTo(258 - 235);
  });
});

describe('BestSellingSection (best-selling.jpg + concave GSAP showcase)', () => {
  it('renders centered serif heading with flanking gold hairlines and bottom outline-to-solid CTA', () => {
    const html = renderToStaticMarkup(<BestSellingSection products={BEST_SELLING_PRODUCTS} />);

    expect(html).toContain('<section');
    expect(html).toContain('aria-label="Best selling fragrances"');
    expect(html).toContain('data-bestseller-header="true"');
    expect(html).toContain('justify-center');
    expect(html).toContain('text-[26px]');
    expect(html).toContain('Best Selling Fragrances');
    expect(html).toContain('bg-accent-gold');
    expect(html).not.toContain('All Products');

    expect(html).toContain('data-bestseller-cta="true"');
    expect(html).toContain('href="/shop?sort=best-selling"');
    expect(html).toContain('Explore All Fragrances');
    expect(html).toContain('border-[1.5px]');
    expect(html).toContain('bg-transparent');
    expect(html).toContain('border-brand');
    expect(html).toContain('hover:bg-brand');
    expect(html).toContain('hover:text-white');
  });

  it('renders product cards matching best-selling.jpg tokens and real studio .webp assets', () => {
    const html = renderToStaticMarkup(<BestSellingSection products={BEST_SELLING_PRODUCTS} />);

    expect(BEST_SELLING_PRODUCTS.length).toBe(8);
    expect(html).toContain('bg-[#F0F0F4]');
    expect(html).toContain('aspect-[302/360]');
    expect(html).toContain('/products/product-luquid-brun-french-avenue.webp');
    expect(html).toContain('/products/product-rayhaan-lion.webp');
    expect(html).toContain('French Avenue Liquid Brun');
    expect(html).toContain('Rayhaan Lion');
    expect(html).toContain('৳2750');
    expect(html).toContain('৳3200');
    expect(html).not.toContain('Tk.');
    expect(html).toContain('line-through');
    expect(html).toContain('tabular-nums');

    // Top-right Add to Favourite button + responsive solid Add to Cart button
    expect(html).toContain('data-favorite-btn="true"');
    expect(html).toContain('top-3 right-3');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('Add French Avenue Liquid Brun to favourites');
    expect(html).toContain('duration-[250ms]');
    expect(html).toContain('hover:scale-110');
    expect(html).toContain('group-hover/fav:scale-110');

    expect(html).toContain('data-add-to-cart-btn="true"');
    expect(html).toContain('Add to Cart');
    expect(html).toContain('bg-brand');
    expect(html).toContain('duration-300');
    expect(html).toContain('ease-editorial');
    expect(html).toContain('lg:translate-y-3');
    expect(html).toContain('lg:opacity-0');
    expect(html).toContain('lg:group-hover:opacity-100');
    expect(html).toContain('lg:group-focus-within:opacity-100');
    expect(html).toContain('motion-reduce:transition-none');
  });

  it('renders the isolated 3D concave viewport, inset mobile controls, pagination tabs, and reduced-motion grid fallback', () => {
    const html = renderToStaticMarkup(<BestSellingSection products={BEST_SELLING_PRODUCTS} />);

    expect(html).toContain('data-bestseller-stage="true"');
    expect(html).toContain('data-bestseller-viewport="true"');
    expect(html).toContain('h-[496px]');
    expect(html).toContain('sm:h-[516px]');
    expect(html).toContain('data-concave-card="true"');
    expect(html).toContain('data-concave-control="prev"');
    expect(html).toContain('data-concave-control="next"');
    expect(html).toContain('px-10');
    expect(html).toContain('max-w-[360px]');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('01 / 08');
    expect(html).toContain('motion-reduce:hidden');
    expect(html).toContain('data-bestseller-reduced-grid="true"');
    expect(html).toContain('motion-reduce:grid');
  });
});

describe('BestSellingSection first paint (before JavaScript runs)', () => {
  it('server-renders every card at its concave position instead of stacking them in the centre', () => {
    const html = renderToStaticMarkup(<BestSellingSection products={BEST_SELLING_PRODUCTS} />);
    const cards = [...html.matchAll(/<div[^>]*data-concave-card="true"[^>]*>/g)].map((m) => m[0]);
    expect(cards.length).toBe(BEST_SELLING_PRODUCTS.length);

    const transforms = cards.map((tag) => /transform:([^;"]+)/.exec(tag)?.[1] ?? '');
    expect(transforms.every(Boolean)).toBe(true);
    // Distinct positions: no two cards share a transform.
    expect(new Set(transforms).size).toBe(cards.length);
    // The first card is the centred, front-facing one.
    expect(transforms[0]).toContain('translate3d(0px, 0px, 0px)');
    // Cards beyond the visible arc start hidden and non-interactive.
    const hidden = cards.filter((tag) => tag.includes('aria-hidden="true"'));
    for (const tag of hidden) {
      expect(tag).toContain('opacity:0');
      expect(tag).toContain('pointer-events:none');
    }
  });

  it('uses the same numbers as the GSAP transforms', () => {
    const style = concaveCardInitialStyle(1);
    const t = computeConcaveCardTransform(1);
    expect(style.transform).toBe(
      `translate3d(${t.x}px, 0px, ${t.z}px) rotateY(${t.rotationY}deg) scale(${t.scale})`,
    );
    expect(style.opacity).toBe(t.opacity);
    expect(style.zIndex).toBe(t.zIndex);
    expect(concaveCardInitialStyle(4).pointerEvents).toBe('none');
  });
});
