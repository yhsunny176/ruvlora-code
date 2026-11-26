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
] as const;

export interface MenCollectionSectionProps {
  title?: string;
  products?: readonly StorefrontProduct[];
  ctaLabel?: string;
  ctaHref?: string;
  onAddToCart?: (product: StorefrontProduct) => void;
  onToggleFavorite?: (product: StorefrontProduct) => void;
  className?: string;
}

/**
 * Storefront Men Collection Section (Section 11 — The Gentleman's Collection,
 * matching `ruvlora-design/gentleman's-collection.jpg`) on `#FDFDFD` with shared
 * ProductCard quick actions and a restrained GSAP ScrollTrigger.batch entrance.
 */
export function MenCollectionSection({
  title = "The Gentleman's Collection",
  products = MEN_COLLECTION_PRODUCTS,
  ctaLabel,
  ctaHref,
  onAddToCart,
  onToggleFavorite,
  className,
}: MenCollectionSectionProps): React.JSX.Element {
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
        gsap.from('[data-men-collection-header="true"]', {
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
          '[data-men-collection-card="true"]',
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

        const ctaEl = sectionRef.current?.querySelector<HTMLElement>(
          '[data-men-collection-cta="true"]',
        );
        if (ctaEl) {
          gsap.from(ctaEl, {
            y: 12,
            opacity: 0,
            duration: 0.5,
            ease: MOTION_CONFIG.revealEase,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: ctaEl,
              start: 'top 92%',
              once: true,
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
        'w-full overflow-x-clip bg-[var(--color-surface-background)] py-20 xl:py-[96px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-20">
        {/* Centered Editorial Section Header */}
        <div
          data-men-collection-header="true"
          className="flex items-center justify-center gap-6 text-center"
        >
          <span
            aria-hidden="true"
            className="block h-px w-[40px] shrink-0 bg-[var(--color-accent-gold)]"
          />
          <h2 className="font-serif text-[44px] leading-[1.15] font-normal tracking-[-0.01em] text-[var(--color-ink-brand)]">
            {title}
          </h2>
          <span
            aria-hidden="true"
            className="block h-px w-[40px] shrink-0 bg-[var(--color-accent-gold)]"
          />
        </div>

        {/* 4-Column Desktop Editorial Product Grid */}
        <div data-men-collection-grid="true" className="mt-14 grid grid-cols-4 gap-[24px]">
          {products.map((product) => (
            <div key={product.id} data-men-collection-card="true">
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

        {/* Optional Outline-to-Solid CTA when configured */}
        {ctaLabel && ctaHref ? (
          <div data-men-collection-cta="true" className="mt-12 flex justify-center">
            <Link
              href={ctaHref}
              data-men-collection-cta-link="true"
              className="inline-flex min-h-[48px] items-center justify-center rounded-[4px] border-[1.5px] border-[var(--color-ink-brand)] bg-transparent px-8 py-3 font-sans text-[15px] leading-none font-normal tracking-[0.02em] text-[var(--color-ink-brand)] transition-[color,background-color,border-color,transform] duration-300 ease-[var(--ease-editorial)] hover:bg-[var(--color-ink-brand)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-border-focus)] active:scale-[0.98] active:bg-[#1A0E09] motion-reduce:transition-none"
            >
              {ctaLabel}
            </Link>
          </div>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {actionStatusMessage}
      </p>
    </section>
  );
}
