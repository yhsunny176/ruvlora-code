'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowRight, ChevronLeft, ChevronRight } from '@deemlol/next-icons';
import { ProductCard, type StorefrontProduct } from '@/components/product/product-card';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export const MEN_COLLECTION_PRODUCTS: readonly StorefrontProduct[] = [
  {
    id: 'men-french-avenue-liquid-brun',
    name: 'French Avenue Liquid Brun',
    slug: 'french-avenue-liquid-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3200,
    priceBdt: 2750,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun eau de parfum bottle on studio pedestal',
  },
  {
    id: 'men-rayhaan-lion',
    name: 'Rayhaan Lion',
    slug: 'rayhaan-lion',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3600,
    priceBdt: 3150,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion black and gold medallion perfume bottle',
  },
  {
    id: 'men-french-avenue-liquid-brun-elixir',
    name: 'French Avenue Liquid Brun Elixir',
    slug: 'french-avenue-liquid-brun-elixir',
    brand: 'French Avenue',
    compareAtPriceBdt: 3450,
    priceBdt: 2950,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun Elixir warm spiced perfume bottle',
  },
  {
    id: 'men-rayhaan-lion-intense',
    name: 'Rayhaan Lion Intense',
    slug: 'rayhaan-lion-intense',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3800,
    priceBdt: 3290,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Lion Intense perfume bottle with gold crest',
  },
  {
    id: 'men-french-avenue-amber-brun',
    name: 'French Avenue Amber Brun',
    slug: 'french-avenue-amber-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3300,
    priceBdt: 2850,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Amber Brun warm spiced fragrance bottle',
  },
  {
    id: 'men-rayhaan-nocturne-oud',
    name: 'Rayhaan Nocturne Oud',
    slug: 'rayhaan-nocturne-oud',
    brand: 'Rayhaan',
    compareAtPriceBdt: 4100,
    priceBdt: 3590,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Nocturne Oud extrait de parfum bottle',
  },
  {
    id: 'men-french-avenue-bourbon-leather',
    name: 'French Avenue Bourbon Leather',
    slug: 'french-avenue-bourbon-leather',
    brand: 'French Avenue',
    compareAtPriceBdt: 3850,
    priceBdt: 3350,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Bourbon Leather bottle on pedestal',
  },
  {
    id: 'men-rayhaan-imperium-bergamot',
    name: 'Rayhaan Imperium Bergamot',
    slug: 'rayhaan-imperium-bergamot',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3100,
    priceBdt: 2650,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Imperium Bergamot fresh aromatic perfume bottle',
  },
] as const;

export interface MenCollectionSectionProps {
  title?: string;
  subtitle?: string;
  featureImageSrc?: string;
  featureImageAlt?: string;
  products?: readonly StorefrontProduct[];
  ctaLabel?: string;
  ctaHref?: string;
  onAddToCart?: (product: StorefrontProduct) => void;
  onToggleFavorite?: (product: StorefrontProduct) => void;
  className?: string;
}

/**
 * Storefront Men Collection Section (Section 11 — Editorial Lookbook Split).
 * Pairs one seamless portrait feature panel with a crisp horizontal strip of
 * 8 pure ProductCards and a clip-path + card-glide GSAP entrance.
 */
export function MenCollectionSection({
  title = "The Gentleman's Collection",
  subtitle = 'Spiced woods, smoked leather, and warm amber — curated for lasting presence.',
  featureImageSrc = '/products/product-rayhaan-lion.webp',
  featureImageAlt = 'Rayhaan Lion black and gold medallion perfume bottle in editorial spotlight',
  products = MEN_COLLECTION_PRODUCTS,
  ctaLabel = "Shop Men's Collection",
  ctaHref = '/shop?gender=male',
  onAddToCart,
  onToggleFavorite,
  className,
}: MenCollectionSectionProps): React.JSX.Element {
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [addedProductId, setAddedProductId] = React.useState<string | null>(null);
  const [actionStatusMessage, setActionStatusMessage] = React.useState('');
  const [canScrollPrev, setCanScrollPrev] = React.useState(false);
  const [canScrollNext, setCanScrollNext] = React.useState(products.length > 2);
  const [scrollProgress, setScrollProgress] = React.useState(0);

  const sectionRef = React.useRef<HTMLElement>(null);
  const stripRef = React.useRef<HTMLDivElement>(null);
  const addedTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (addedTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(addedTimerRef.current);
      }
    };
  }, []);

  const syncStripScroll = React.useCallback(() => {
    const el = stripRef.current;
    if (!el) {
      return;
    }
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft < maxScroll - 4);
    setScrollProgress(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 1);
  }, []);

  React.useEffect(() => {
    syncStripScroll();
    if (typeof window === 'undefined') {
      return;
    }

    const handleResize = (): void => syncStripScroll();
    window.addEventListener('resize', handleResize);

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined' && stripRef.current) {
      observer = new ResizeObserver(() => syncStripScroll());
      observer.observe(stripRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      observer?.disconnect();
    };
  }, [syncStripScroll, products.length]);

  const scrollStripBy = (direction: -1 | 1): void => {
    const el = stripRef.current;
    if (!el) {
      return;
    }
    const step = Math.max(288, Math.round(el.clientWidth * 0.72));
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: direction * step,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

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
        const featureEl = sectionRef.current?.querySelector<HTMLElement>(
          '[data-men-lookbook-feature="true"]',
        );
        const featureImg = sectionRef.current?.querySelector<HTMLElement>(
          '[data-men-feature-image="true"]',
        );

        if (featureEl) {
          gsap.from(featureEl, {
            clipPath: 'inset(0 0 10% 0)',
            duration: 0.75,
            ease: 'power2.out',
            clearProps: 'clipPath',
            scrollTrigger: {
              trigger: featureEl,
              start: 'top 85%',
              once: true,
              invalidateOnRefresh: true,
            },
          });
        }

        if (featureImg) {
          gsap.from(featureImg, {
            scale: 1.06,
            duration: 0.75,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: featureEl ?? featureImg,
              start: 'top 85%',
              once: true,
              invalidateOnRefresh: true,
            },
          });
        }

        const cards = gsap.utils.toArray<HTMLElement>(
          '[data-men-collection-card="true"]',
          sectionRef.current,
        );
        if (cards.length > 0) {
          gsap.from(cards, {
            x: 24,
            opacity: 0,
            duration: 0.6,
            stagger: 0.07,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '[data-men-strip="true"]',
              start: 'top 86%',
              once: true,
              invalidateOnRefresh: true,
            },
          });
        }
      });

      return () => mm.revert();
    },
    { dependencies: [products.length], scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      aria-label={title}
      data-men-collection-section="true"
      className={cn(
        'w-full overflow-x-clip bg-[var(--color-surface-background)] py-12 sm:py-14 md:py-16 lg:py-20 xl:py-[96px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        <div className="grid grid-cols-1 gap-8 md:gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-8 xl:gap-12">
          {/* Left Column: Seamless Portrait Lookbook Feature Panel */}
          <div
            data-men-lookbook-feature="true"
            className="relative flex min-h-[380px] flex-col justify-end overflow-hidden bg-[#F0F0F4] sm:min-h-[420px] md:min-h-[460px] lg:col-span-5 lg:min-h-[520px] xl:min-h-[540px]"
          >
            <img
              data-men-feature-image="true"
              src={featureImageSrc}
              alt={featureImageAlt}
              width={640}
              height={840}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-[#1C1505]/85 via-[#1C1505]/40 to-transparent"
            />
            <div className="relative z-10 p-6 sm:p-8 xl:p-10">
              <h2 className="font-serif text-[30px] leading-[1.06] font-normal tracking-[-0.015em] text-balance text-white min-[375px]:text-[34px] sm:text-[38px] md:text-[42px] lg:text-[40px] xl:text-[48px]">
                {title}
              </h2>
              {subtitle ? (
                <p className="mt-2.5 max-w-[34ch] font-sans text-[14px] leading-[1.55] font-normal text-white/85 sm:mt-3 sm:text-[15px]">
                  {subtitle}
                </p>
              ) : null}
              {ctaLabel && ctaHref ? (
                <Link
                  href={ctaHref}
                  data-men-collection-cta-link="true"
                  className="group/cta mt-5 inline-flex min-h-[48px] items-center gap-2.5 rounded-[4px] border border-white/60 bg-transparent px-6 py-3 font-sans text-[14px] leading-none font-medium tracking-[0.02em] text-white transition-[color,background-color,border-color,transform] duration-300 ease-[var(--ease-editorial)] hover:border-[var(--color-accent-gold)] hover:bg-[var(--color-accent-gold)] hover:text-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-accent-gold)] active:scale-[0.98] motion-reduce:transition-none sm:mt-6 sm:px-7"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight
                    size={16}
                    aria-hidden="true"
                    className="transition-transform duration-300 ease-[var(--ease-editorial)] group-hover/cta:translate-x-1 motion-reduce:transition-none"
                  />
                </Link>
              ) : null}
            </div>
          </div>

          {/* Right Column: Minimal Strip Controls + Crisp 8-Card Horizontal Strip */}
          <div className="flex min-w-0 flex-col justify-between lg:col-span-7">
            <div className="flex items-center justify-end border-b border-[var(--color-border-hairline)] pb-3 sm:pb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-men-strip-prev="true"
                  aria-label="Scroll men's fragrances left"
                  disabled={!canScrollPrev}
                  onClick={() => scrollStripBy(-1)}
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border border-[var(--color-border-navbar)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)] transition-[color,background-color,border-color,transform,opacity] duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-accent-gold)] hover:text-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-men-strip-next="true"
                  aria-label="Scroll men's fragrances right"
                  disabled={!canScrollNext}
                  onClick={() => scrollStripBy(1)}
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[4px] border border-[var(--color-border-navbar)] bg-[var(--color-surface-background)] text-[var(--color-ink-primary)] transition-[color,background-color,border-color,transform,opacity] duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-accent-gold)] hover:text-[var(--color-ink-brand)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none"
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              ref={stripRef}
              data-men-strip="true"
              onScroll={syncStripScroll}
              className="mt-5 flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto scroll-smooth pb-2 sm:mt-6 sm:gap-5 lg:mt-7 lg:gap-6 [&::-webkit-scrollbar]:hidden"
            >
              {products.map((product) => (
                <div
                  key={product.id}
                  data-men-collection-card="true"
                  className="w-[248px] shrink-0 snap-start min-[375px]:w-[260px] sm:w-[252px] md:w-[260px] lg:w-[244px] xl:w-[264px]"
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

            <div
              aria-hidden="true"
              data-men-strip-progress="true"
              className="mt-5 h-[1.5px] w-full overflow-hidden bg-[var(--color-border-hairline)] lg:mt-6"
            >
              <div
                style={{
                  transform: `scaleX(${Math.max(0.25, scrollProgress)})`,
                  transformOrigin: 'left center',
                }}
                className="h-full w-full bg-[var(--color-accent-gold)] transition-transform duration-200 ease-[var(--ease-editorial)] motion-reduce:transition-none"
              />
            </div>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {actionStatusMessage}
      </p>
    </section>
  );
}
