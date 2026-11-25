'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ProductCard, type StorefrontProduct } from '@/components/product/product-card';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export const WINTER_FRAGRANCES: readonly StorefrontProduct[] = [
  {
    id: 'winter-french-avenue-liquid-brun',
    name: 'French Avenue Liquid Brun',
    slug: 'french-avenue-liquid-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3200,
    priceBdt: 2750,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun eau de parfum bottle on studio pedestal',
  },
  {
    id: 'winter-rayhaan-lion',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3600,
    priceBdt: 3150,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion black and gold medallion perfume bottle',
  },
  {
    id: 'winter-french-avenue-liquid-brun-elixir',
    name: 'French Avenue Liquid Brun Elixir',
    slug: 'french-avenue-liquid-brun-elixir',
    brand: 'French Avenue',
    compareAtPriceBdt: 3450,
    priceBdt: 2950,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun Elixir warm spiced perfume bottle',
  },
  {
    id: 'winter-rayhaan-nocturne-gold',
    name: 'Rayhaan Nocturne Gold',
    slug: 'rayhaan-nocturne-gold',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3900,
    priceBdt: 3390,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Nocturne Gold eau de parfum bottle',
  },
  {
    id: 'winter-french-avenue-amber-brun',
    name: 'French Avenue Amber Brun',
    slug: 'french-avenue-amber-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3300,
    priceBdt: 2850,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Amber Brun warm spiced fragrance bottle',
  },
  {
    id: 'winter-rayhaan-lion-intense',
    name: 'Rayhaan Lion Intense',
    slug: 'rayhaan-lion-intense',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3800,
    priceBdt: 3290,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion Intense perfume bottle with gold crest',
  },
  {
    id: 'winter-french-avenue-bourbon-brun',
    name: 'French Avenue Bourbon Brun',
    slug: 'french-avenue-bourbon-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3250,
    priceBdt: 2790,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Bourbon Brun bottle in warm amber finish',
  },
  {
    id: 'winter-rayhaan-imperium-lion',
    name: 'Rayhaan Imperium Lion',
    slug: 'rayhaan-imperium-lion',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3750,
    priceBdt: 3250,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Imperium Lion luxury perfume bottle',
  },
  {
    id: 'winter-french-avenue-spiced-vanilla-reserve',
    name: 'French Avenue Spiced Vanilla Reserve',
    slug: 'french-avenue-spiced-vanilla-reserve',
    brand: 'French Avenue',
    compareAtPriceBdt: 3550,
    priceBdt: 3050,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Spiced Vanilla Reserve winter perfume bottle',
  },
  {
    id: 'winter-rayhaan-velvet-oud',
    name: 'Rayhaan Velvet Oud',
    slug: 'rayhaan-velvet-oud',
    brand: 'Rayhaan',
    compareAtPriceBdt: 4100,
    priceBdt: 3550,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Velvet Oud eau de parfum bottle',
  },
  {
    id: 'winter-french-avenue-smoked-praline',
    name: 'French Avenue Smoked Praline',
    slug: 'french-avenue-smoked-praline',
    brand: 'French Avenue',
    compareAtPriceBdt: 3400,
    priceBdt: 2890,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Smoked Praline winter fragrance bottle',
  },
  {
    id: 'winter-rayhaan-royal-ambergris',
    name: 'Rayhaan Royal Ambergris',
    slug: 'rayhaan-royal-ambergris',
    brand: 'Rayhaan',
    compareAtPriceBdt: 4200,
    priceBdt: 3650,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Royal Ambergris luxury perfume bottle',
  },
] as const;

export interface SeasonalFragrancesSectionProps {
  season?: string;
  title?: string;
  subtitle?: string;
  products?: readonly StorefrontProduct[];
  ctaLabel?: string;
  ctaHref?: string;
  onAddToCart?: (product: StorefrontProduct) => void;
  onToggleFavorite?: (product: StorefrontProduct) => void;
  className?: string;
}

/**
 * Storefront Seasonal Fragrances Section (Section 6 — Winter’s Most Wanted Scents).
 * Uses a normal responsive 2-column mobile / 4-column desktop editorial card grid
 * on warm ivory (`#FEF9EF`) with ScrollTrigger.batch row-by-row stagger reveals.
 */
export function SeasonalFragrancesSection({
  season = 'winter',
  title = 'Winter’s Most Wanted Scents',
  subtitle = 'Rich vanilla, smoky oud & warm amber — the fragrances everyone is reaching for this winter.',
  products = WINTER_FRAGRANCES,
  ctaLabel = 'View All Winter Collection',
  ctaHref = '/shop?season=winter',
  onAddToCart,
  onToggleFavorite,
  className,
}: SeasonalFragrancesSectionProps): React.JSX.Element {
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [addedProductId, setAddedProductId] = React.useState<string | null>(null);
  const [actionStatusMessage, setActionStatusMessage] = React.useState('');

  const sectionRef = React.useRef<HTMLElement>(null);
  const addedTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const handleToggleFavorite = React.useCallback(
    (product: StorefrontProduct) => {
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (next.has(product.id)) {
          next.delete(product.id);
          setActionStatusMessage(`Removed ${product.name} from favourites`);
        } else {
          next.add(product.id);
          setActionStatusMessage(`Added ${product.name} to favourites`);
        }
        return next;
      });
      onToggleFavorite?.(product);
    },
    [onToggleFavorite],
  );

  const handleAddToCart = React.useCallback(
    (product: StorefrontProduct) => {
      setAddedProductId(product.id);
      setActionStatusMessage(`Added ${product.name} to cart`);
      if (typeof window !== 'undefined') {
        if (addedTimerRef.current !== null) {
          window.clearTimeout(addedTimerRef.current);
        }
        addedTimerRef.current = window.setTimeout(() => {
          setAddedProductId((current) => (current === product.id ? null : current));
          addedTimerRef.current = null;
        }, 1600);
      }
      onAddToCart?.(product);
    },
    [onAddToCart],
  );

  useGSAP(
    () => {
      if (products.length === 0 || !sectionRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-seasonal-header="true"]', {
          y: MOTION_CONFIG.revealYOffset,
          opacity: 0,
          duration: MOTION_CONFIG.revealDuration,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            once: true,
          },
        });

        const cards = gsap.utils.toArray<HTMLElement>(
          '[data-seasonal-card="true"]',
          sectionRef.current,
        );
        if (cards.length > 0) {
          gsap.set(cards, { y: MOTION_CONFIG.revealYOffset, opacity: 0 });
          ScrollTrigger.batch(cards, {
            batchMax: 4,
            start: 'top 86%',
            once: true,
            onEnter: (batch) => {
              gsap.to(batch, {
                y: 0,
                opacity: 1,
                duration: MOTION_CONFIG.revealDuration,
                stagger: MOTION_CONFIG.revealStagger,
                ease: MOTION_CONFIG.revealEase,
                clearProps: 'transform,opacity',
                overwrite: true,
              });
            },
          });
        }

        gsap.from('[data-seasonal-cta="true"]', {
          y: 12,
          opacity: 0,
          duration: 0.5,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '[data-seasonal-cta="true"]',
            start: 'top 92%',
            once: true,
          },
        });
      });

      return () => mm.revert();
    },
    { dependencies: [products.length], scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      aria-label={title}
      data-season={season}
      className={cn('w-full bg-[var(--color-surface-warm)] py-16 md:py-20 xl:py-[96px]', className)}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        {/* Centered Editorial Section Header */}
        <div
          data-seasonal-header="true"
          className="flex flex-col items-center justify-center text-center"
        >
          <div className="flex items-center justify-center gap-3 text-center sm:gap-4 md:gap-6">
            <span
              aria-hidden="true"
              className="block h-px w-6 shrink-0 bg-[var(--color-accent-gold)] sm:w-8 md:w-[40px]"
            />
            <h2 className="font-serif text-[26px] leading-[1.15] font-normal tracking-[-0.01em] text-[var(--color-ink-brand)] min-[375px]:text-[30px] sm:text-[34px] md:text-[40px] xl:text-[44px]">
              {title}
            </h2>
            <span
              aria-hidden="true"
              className="block h-px w-6 shrink-0 bg-[var(--color-accent-gold)] sm:w-8 md:w-[40px]"
            />
          </div>

          {subtitle ? (
            <p className="mt-3 max-w-[580px] font-sans text-[14px] leading-[1.5] font-normal text-[var(--color-ink-secondary)] sm:text-[15px]">
              {subtitle}
            </p>
          ) : null}
        </div>

        {/* Normal Editorial Grid: 1 Column (first 4 cards) on Mobile, 2 Columns on sm, 4 Columns on Desktop */}
        <div
          data-seasonal-grid="true"
          className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-6 md:mt-12 lg:grid-cols-4 xl:mt-14 xl:gap-[24px]"
        >
          {products.map((product, index) => (
            <div
              key={product.id}
              data-seasonal-card="true"
              className={index >= 4 ? 'hidden sm:block' : undefined}
            >
              <ProductCard
                product={product}
                isFavorite={favoriteIds.has(product.id)}
                isAdded={addedProductId === product.id}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddToCart}
              />
            </div>
          ))}
        </div>

        {/* Bottom Centered Outline-to-Solid CTA */}
        <div data-seasonal-cta="true" className="mt-10 flex justify-center md:mt-12">
          <Link
            href={ctaHref}
            data-seasonal-cta-link="true"
            className="inline-flex min-h-[48px] items-center justify-center rounded-[4px] border-[1.5px] border-[var(--color-ink-brand)] bg-transparent px-8 py-3 font-sans text-[15px] leading-none font-normal tracking-[0.02em] text-[var(--color-ink-brand)] transition-[color,background-color,border-color,transform] duration-300 ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-brand)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-border-focus)] active:scale-[0.98] active:bg-[#1A0E09] motion-reduce:transition-none"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {actionStatusMessage}
      </p>
    </section>
  );
}
