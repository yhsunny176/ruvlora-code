'use client';

import * as React from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ProductCard, type StorefrontProduct } from '@/components/product/product-card';
import { cn } from '@/lib/utils';
import { buildCardCartItemInput, useCartStore } from '@/stores/cart-store';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type WomenScentFamily = 'all' | 'floral-musk' | 'sweet-gourmand' | 'warm-amber';

export interface WomenScentFamilyTab {
  readonly id: WomenScentFamily;
  readonly label: string;
}

export const WOMEN_SCENT_FAMILY_TABS: readonly WomenScentFamilyTab[] = [
  { id: 'all', label: 'All' },
  { id: 'floral-musk', label: 'Floral & Musk' },
  { id: 'sweet-gourmand', label: 'Sweet & Gourmand' },
  { id: 'warm-amber', label: 'Warm & Amber' },
] as const;

export interface WomenCollectionProduct extends StorefrontProduct {
  /** Omitted when the product's scent family has no tab; it then shows under "All" only. */
  readonly family?: Exclude<WomenScentFamily, 'all'>;
  readonly noteSummary?: string;
}

export const WOMEN_COLLECTION_PRODUCTS: readonly WomenCollectionProduct[] = [
  {
    id: 'women-french-avenue-velvet-rose',
    name: 'French Avenue Velvet Rose',
    slug: 'french-avenue-velvet-rose',
    brand: 'French Avenue',
    compareAtPriceBdt: 3400,
    priceBdt: 2890,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Velvet Rose eau de parfum bottle on studio pedestal',
    family: 'floral-musk',
    noteSummary: 'Damask Rose · White Musk · Pink Peony',
  },
  {
    id: 'women-rayhaan-blush-vanilla',
    name: 'Rayhaan Blush Vanilla',
    slug: 'rayhaan-blush-vanilla',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3200,
    priceBdt: 2750,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Blush Vanilla signature perfume bottle',
    family: 'sweet-gourmand',
    noteSummary: 'Madagascar Vanilla · Praline · Tonka Bean',
  },
  {
    id: 'women-french-avenue-amber-silk',
    name: 'French Avenue Amber Silk',
    slug: 'french-avenue-amber-silk',
    brand: 'French Avenue',
    compareAtPriceBdt: 3750,
    priceBdt: 3250,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Amber Silk luminous perfume bottle',
    family: 'warm-amber',
    noteSummary: 'Golden Amber · Jasmine Sambac · Cashmere Wood',
  },
  {
    id: 'women-rayhaan-iris-nocturne',
    name: 'Rayhaan Iris Nocturne',
    slug: 'rayhaan-iris-nocturne',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3500,
    priceBdt: 2990,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Iris Nocturne eau de parfum bottle',
    family: 'floral-musk',
    noteSummary: 'Orris Butter · Bergamot · Powdery Musk',
  },
  {
    id: 'women-french-avenue-caramel-suede',
    name: 'French Avenue Caramel Suede',
    slug: 'french-avenue-caramel-suede',
    brand: 'French Avenue',
    compareAtPriceBdt: 3600,
    priceBdt: 3100,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Caramel Suede warm gourmand perfume bottle',
    family: 'sweet-gourmand',
    noteSummary: 'Salted Caramel · Almond Blossom · Sandalwood',
  },
  {
    id: 'women-rayhaan-saffron-veil',
    name: 'Rayhaan Saffron Veil',
    slug: 'rayhaan-saffron-veil',
    brand: 'Rayhaan',
    compareAtPriceBdt: 4050,
    priceBdt: 3490,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Saffron Veil extrait de parfum bottle',
    family: 'warm-amber',
    noteSummary: 'Red Saffron · Turkish Rose · Ambergris',
  },
  {
    id: 'women-french-avenue-peony-lumiere',
    name: 'French Avenue Peony Lumière',
    slug: 'french-avenue-peony-lumiere',
    brand: 'French Avenue',
    compareAtPriceBdt: 3150,
    priceBdt: 2690,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Peony Lumière floral perfume bottle on pedestal',
    family: 'floral-musk',
    noteSummary: 'Lychee · Pink Peony · Sheer Cedar',
  },
  {
    id: 'women-rayhaan-honeyed-oud',
    name: 'Rayhaan Honeyed Oud',
    slug: 'rayhaan-honeyed-oud',
    brand: 'Rayhaan',
    compareAtPriceBdt: 3900,
    priceBdt: 3350,
    imageSrc: '/products/product-rayhaan-lion.webp',
    imageAlt: 'Rayhaan Honeyed Oud golden amber perfume bottle',
    family: 'warm-amber',
    noteSummary: 'Wild Honey · Orange Blossom · Soft Oud',
  },
] as const;

export interface WomenCollectionSectionProps {
  title?: string;
  products?: readonly WomenCollectionProduct[];
  ctaLabel?: string;
  ctaHref?: string;
  onAddToCart?: (product: WomenCollectionProduct) => void;
  onToggleFavorite?: (product: WomenCollectionProduct) => void;
  className?: string;
}

/**
 * Storefront Women Collection Section (Section 13 — Architectural Hairline-Ruled
 * 8-Card Boutique Gallery, Responsive 320px–1440px). Displays 8 women's
 * fragrances in a 1-col / 2-col / 4-col hairline-ruled showcase with
 * scent-family filtering.
 */
export function WomenCollectionSection({
  title = 'Her Signature Scent',
  products = WOMEN_COLLECTION_PRODUCTS,
  ctaLabel = "Explore All Women's",
  ctaHref = '/shop?gender=female',
  onAddToCart,
  onToggleFavorite,
  className,
}: WomenCollectionSectionProps): React.JSX.Element {
  const [activeFamily, setActiveFamily] = React.useState<WomenScentFamily>('all');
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

  const filteredProducts = React.useMemo(
    () =>
      activeFamily === 'all'
        ? products
        : products.filter((product) => product.family === activeFamily),
    [products, activeFamily],
  );

  // Tabs with no products are hidden so a small live catalog never shows an empty grid.
  const visibleTabs = React.useMemo(
    () =>
      WOMEN_SCENT_FAMILY_TABS.filter(
        (tab) => tab.id === 'all' || products.some((product) => product.family === tab.id),
      ),
    [products],
  );

  const resolveWomenProduct = React.useCallback(
    (product: StorefrontProduct): WomenCollectionProduct | undefined =>
      products.find((item) => item.id === product.id),
    [products],
  );

  const handleToggleFavorite = React.useCallback(
    (product: StorefrontProduct) => {
      const wasFavorite = favoriteIds.has(product.id);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFavorite) {
          next.delete(product.id);
        } else {
          next.add(product.id);
        }
        return next;
      });
      toast.success(
        wasFavorite
          ? `Removed ${product.name} from favourites`
          : `Added ${product.name} to favourites`,
      );
      const womenProduct = resolveWomenProduct(product);
      if (womenProduct) {
        onToggleFavorite?.(womenProduct);
      }
    },
    [favoriteIds, onToggleFavorite, resolveWomenProduct],
  );

  const handleAddToCart = React.useCallback(
    (product: StorefrontProduct) => {
      useCartStore.getState().addItem(buildCardCartItemInput(product));
      setAddedProductId(product.id);
      toast.success(`Added ${product.name} to cart`);
      if (typeof window !== 'undefined') {
        if (addedTimerRef.current !== null) {
          window.clearTimeout(addedTimerRef.current);
        }
        addedTimerRef.current = window.setTimeout(() => {
          setAddedProductId((current) => (current === product.id ? null : current));
          addedTimerRef.current = null;
        }, 1600);
      }
      const womenProduct = resolveWomenProduct(product);
      if (womenProduct) {
        onAddToCart?.(womenProduct);
      }
    },
    [onAddToCart, resolveWomenProduct],
  );

  const { contextSafe } = useGSAP(
    () => {
      if (products.length === 0 || !sectionRef.current) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-women-collection-header="true"]', {
          y: 16,
          opacity: 0,
          duration: 0.6,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            once: true,
          },
        });

        gsap.from('[data-women-header-line="true"]', {
          scaleX: 0,
          duration: 0.6,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            once: true,
          },
        });

        const cards = gsap.utils.toArray<HTMLElement>(
          '[data-women-collection-card="true"]',
          sectionRef.current,
        );
        if (cards.length > 0) {
          gsap.set(cards, { y: 18, opacity: 0 });
          ScrollTrigger.batch(cards, {
            batchMax: 4,
            start: 'top 86%',
            once: true,
            onEnter: (batch) => {
              gsap.to(batch, {
                y: 0,
                opacity: 1,
                duration: 0.55,
                stagger: 0.055,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
                overwrite: true,
              });
            },
          });
        }

        const ctaEl = sectionRef.current?.querySelector<HTMLElement>(
          '[data-women-collection-cta="true"]',
        );
        if (ctaEl) {
          gsap.from(ctaEl, {
            y: 12,
            opacity: 0,
            duration: 0.5,
            ease: 'power2.out',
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
    { scope: sectionRef },
  );

  const animateFamilyChange = contextSafe(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !sectionRef.current
    ) {
      return;
    }

    const cards = gsap.utils.toArray<HTMLElement>(
      '[data-women-collection-card="true"]',
      sectionRef.current,
    );
    if (cards.length > 0) {
      gsap.fromTo(
        cards,
        { y: 10, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.32,
          stagger: 0.04,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          overwrite: true,
        },
      );
    }
    ScrollTrigger.refresh();
  });

  const handleSelectFamily = (tab: WomenScentFamilyTab): void => {
    setActiveFamily(tab.id);
    setActionStatusMessage(`Showing ${tab.label} women's fragrances`);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => animateFamilyChange());
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label={title}
      data-women-collection-section="true"
      className={cn(
        'border-hairline bg-surface w-full overflow-x-clip border-y py-14 sm:py-16 md:py-20 xl:py-[96px]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        {/* Centered Editorial Header */}
        <div data-women-collection-header="true" className="flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-3 sm:gap-4 md:gap-6">
            <span
              aria-hidden="true"
              data-women-header-line="true"
              className="bg-accent-gold block h-px w-6 shrink-0 origin-right sm:w-8 md:w-[40px]"
            />
            <h2 className="text-brand font-serif text-[26px] leading-[1.15] font-normal tracking-[-0.015em] min-[375px]:text-[30px] sm:text-[36px] md:text-[42px] lg:text-[44px] xl:text-[48px] xl:leading-[1.1]">
              {title}
            </h2>
            <span
              aria-hidden="true"
              data-women-header-line="true"
              className="bg-accent-gold block h-px w-6 shrink-0 origin-left sm:w-8 md:w-[40px]"
            />
          </div>
        </div>

        {/* Centered Architectural Scent-Family Filter Bar (hidden when it could not narrow anything) */}
        {visibleTabs.length > 2 ? (
          <div
            role="tablist"
            aria-label="Filter women's collection by scent family"
            data-women-family-tabs="true"
            className="border-hairline mt-6 mb-8 flex w-full max-w-full scrollbar-none items-center justify-start gap-5 overflow-x-auto border-b sm:mt-8 sm:mb-10 sm:justify-center sm:gap-8"
          >
            {visibleTabs.map((tab) => {
              const isSelected = activeFamily === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectFamily(tab)}
                  className={cn(
                    'ease-editorial focus-visible:outline-focus -mb-px inline-flex min-h-[44px] shrink-0 cursor-pointer items-center border-b-2 px-1.5 pb-2.5 font-sans text-[13px] leading-none tracking-[0.02em] whitespace-nowrap transition-[color,border-color] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-4 motion-reduce:transition-none sm:px-1 sm:text-[14px]',
                    isSelected
                      ? 'border-accent-gold text-brand font-medium'
                      : 'text-secondary hover:text-brand border-transparent font-normal',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Hairline-Ruled 8-Card Boutique Gallery Grid */}
        <div
          data-women-gallery-grid="true"
          className="border-hairline grid grid-cols-1 border-t border-l sm:grid-cols-2 lg:grid-cols-4"
        >
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              data-women-collection-card="true"
              className="group/cell border-hairline bg-surface ease-editorial hover:bg-surface-subtle relative min-w-0 border-r border-b p-3 transition-colors duration-300 motion-reduce:transition-none sm:p-4 lg:p-5 xl:p-6"
            >
              <span
                aria-hidden="true"
                className="bg-accent-gold ease-editorial pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 transition-transform duration-300 group-focus-within/cell:scale-x-100 group-hover/cell:scale-x-100 motion-reduce:transition-none"
              />
              <ProductCard
                product={product}
                mobileLayout="horizontal"
                noteSummary={product.noteSummary}
                isFavorite={favoriteIds.has(product.id)}
                isAdded={addedProductId === product.id}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddToCart}
              />
            </div>
          ))}
        </div>

        {/* Bottom-Centered Outline-to-Solid CTA */}
        {ctaLabel && ctaHref ? (
          <div
            data-women-collection-cta="true"
            className="mt-8 flex justify-center sm:mt-10 md:mt-12"
          >
            <Link
              href={ctaHref}
              data-women-collection-cta-link="true"
              className="border-brand text-brand ease-editorial hover:bg-brand focus-visible:outline-focus inline-flex min-h-[48px] w-full max-w-[320px] items-center justify-center rounded-[4px] border-[1.5px] bg-transparent px-8 py-3 font-sans text-[15px] leading-none font-normal tracking-[0.02em] transition-[color,background-color,border-color,transform] duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 active:scale-[0.98] active:bg-[#1A0E09] motion-reduce:transition-none sm:w-auto sm:max-w-none"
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
