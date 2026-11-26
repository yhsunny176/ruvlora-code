'use client';

import * as React from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowRight } from '@deemlol/next-icons';
import { ProductCard, type StorefrontProduct } from '@/components/product/product-card';
import { MOTION_CONFIG } from '@/components/providers/smooth-scroll-provider';
import { cn } from '@/lib/utils';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type MenScentMood = 'all' | 'warm-spiced' | 'woody-oud' | 'fresh-aromatic';

export interface MenScentMoodTab {
  readonly id: MenScentMood;
  readonly label: string;
}

export const MEN_SCENT_MOOD_TABS: readonly MenScentMoodTab[] = [
  { id: 'all', label: 'All Signatures' },
  { id: 'warm-spiced', label: 'Warm & Spiced' },
  { id: 'woody-oud', label: 'Woody & Oud' },
  { id: 'fresh-aromatic', label: 'Fresh & Aromatic' },
] as const;

export interface MenCollectionProduct extends StorefrontProduct {
  readonly mood: Exclude<MenScentMood, 'all'>;
  readonly concentration: string;
  readonly longevity: string;
  readonly notes: {
    readonly top: string;
    readonly heart: string;
    readonly base: string;
  };
}

export const MEN_COLLECTION_PRODUCTS: readonly MenCollectionProduct[] = [
  {
    id: 'men-french-avenue-liquid-brun',
    name: 'French Avenue Liquid Brun',
    slug: 'french-avenue-liquid-brun',
    brand: 'French Avenue',
    compareAtPriceBdt: 3200,
    priceBdt: 2750,
    imageSrc: '/products/product-luquid-brun-french-avenue.webp',
    imageAlt: 'French Avenue Liquid Brun eau de parfum bottle on studio pedestal',
    mood: 'warm-spiced',
    concentration: 'Extrait de Parfum',
    longevity: '10–12 hrs',
    notes: {
      top: 'Cinnamon & Cardamom',
      heart: 'Bourbon Vanilla & Elemi',
      base: 'Praline & Guaiac Wood',
    },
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
    mood: 'fresh-aromatic',
    concentration: 'Eau de Parfum',
    longevity: '8–10 hrs',
    notes: {
      top: 'Bergamot & Pear',
      heart: 'Lavender & Mint',
      base: 'Cedarwood & Amber',
    },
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
    mood: 'warm-spiced',
    concentration: 'Extrait de Parfum',
    longevity: '12+ hrs',
    notes: {
      top: 'Saffron & Nutmeg',
      heart: 'Madagascar Vanilla',
      base: 'Smoked Amber & Tonka',
    },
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
    mood: 'woody-oud',
    concentration: 'Eau de Parfum',
    longevity: '10–12 hrs',
    notes: {
      top: 'Black Pepper & Clove',
      heart: 'Smoky Leather & Incense',
      base: 'Dark Oud & Patchouli',
    },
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
    mood: 'warm-spiced',
    concentration: 'Eau de Parfum',
    longevity: '9–11 hrs',
    notes: {
      top: 'Blood Orange & Spices',
      heart: 'Labdanum & Honey',
      base: 'Warm Amber & Sandalwood',
    },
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
    mood: 'woody-oud',
    concentration: 'Extrait de Parfum',
    longevity: '12+ hrs',
    notes: {
      top: 'Pink Pepper & Cypress',
      heart: 'Cambodian Oud & Rose',
      base: 'Vetiver & Musk',
    },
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
    mood: 'woody-oud',
    concentration: 'Eau de Parfum',
    longevity: '10–12 hrs',
    notes: {
      top: 'Juniper Berry & Cognac',
      heart: 'Suede Leather & Iris',
      base: 'Birch Tar & Oakmoss',
    },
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
    mood: 'fresh-aromatic',
    concentration: 'Eau de Parfum',
    longevity: '8–9 hrs',
    notes: {
      top: 'Calabrian Bergamot & Grapefruit',
      heart: 'Sage & Marine Accord',
      base: 'Ambroxan & White Woods',
    },
  },
] as const;

export interface MenCollectionSectionProps {
  title?: string;
  subtitle?: string;
  products?: readonly MenCollectionProduct[];
  ctaLabel?: string;
  ctaHref?: string;
  onAddToCart?: (product: MenCollectionProduct) => void;
  onToggleFavorite?: (product: MenCollectionProduct) => void;
  className?: string;
}

/**
 * Storefront Men Collection Section (Section 11 — Gentleman's Atelier Split Lookbook).
 * Pairs an asymmetric editorial header + interactive scent-mood filter tabs with a dark
 * Atelier Spotlight (Top/Heart/Base olfactory note breakdown), a staggered 2×2 showcase,
 * and an extended 4-card curated row displaying all 8 men's signatures.
 */
export function MenCollectionSection({
  title = "The Gentleman's Collection",
  subtitle = 'Smoky oud, spiced bourbon vanilla, and crisp leather — composed for lasting presence.',
  products = MEN_COLLECTION_PRODUCTS,
  ctaLabel = "Explore All Men's",
  ctaHref = '/shop?gender=male',
  onAddToCart,
  onToggleFavorite,
  className,
}: MenCollectionSectionProps): React.JSX.Element {
  const [activeMood, setActiveMood] = React.useState<MenScentMood>('all');
  const [spotlightId, setSpotlightId] = React.useState<string | null>(null);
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
      activeMood === 'all' ? products : products.filter((product) => product.mood === activeMood),
    [products, activeMood],
  );

  const spotlightProduct = React.useMemo(
    () =>
      filteredProducts.find((product) => product.id === spotlightId) ??
      filteredProducts[0] ??
      products[0],
    [filteredProducts, spotlightId, products],
  );

  const moodCounts = React.useMemo(() => {
    const counts: Record<MenScentMood, number> = {
      all: products.length,
      'warm-spiced': 0,
      'woody-oud': 0,
      'fresh-aromatic': 0,
    };
    for (const product of products) {
      counts[product.mood] += 1;
    }
    return counts;
  }, [products]);

  const { contextSafe } = useGSAP(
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

        gsap.from('[data-men-spotlight="true"]', {
          y: 20,
          opacity: 0,
          duration: 0.65,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: '[data-men-spotlight="true"]',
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
      });

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  const animateMoodTransition = contextSafe(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !sectionRef.current
    ) {
      return;
    }

    const cards = gsap.utils.toArray<HTMLElement>(
      '[data-men-collection-card="true"]',
      sectionRef.current,
    );
    if (cards.length > 0) {
      gsap.fromTo(
        cards,
        { y: 10, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.35,
          stagger: 0.04,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          overwrite: true,
        },
      );
    }

    const spotlightContent = sectionRef.current.querySelector<HTMLElement>(
      '[data-men-spotlight-content="true"]',
    );
    if (spotlightContent) {
      gsap.fromTo(
        spotlightContent,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.3,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          overwrite: true,
        },
      );
    }
  });

  const animateSpotlightSwap = contextSafe(() => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !sectionRef.current
    ) {
      return;
    }

    const spotlightContent = sectionRef.current.querySelector<HTMLElement>(
      '[data-men-spotlight-content="true"]',
    );
    if (spotlightContent) {
      gsap.fromTo(
        spotlightContent,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.3,
          ease: MOTION_CONFIG.revealEase,
          clearProps: 'transform,opacity',
          overwrite: true,
        },
      );
    }
  });

  const resolveMenProduct = React.useCallback(
    (product: StorefrontProduct): MenCollectionProduct | undefined =>
      products.find((item) => item.id === product.id),
    [products],
  );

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
      const menProduct = resolveMenProduct(product);
      if (menProduct) {
        onToggleFavorite?.(menProduct);
      }
    },
    [onToggleFavorite, resolveMenProduct],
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
      const menProduct = resolveMenProduct(product);
      if (menProduct) {
        onAddToCart?.(menProduct);
      }
    },
    [onAddToCart, resolveMenProduct],
  );

  const handleSelectMood = (tab: MenScentMoodTab): void => {
    setActiveMood(tab.id);
    setSpotlightId(null);
    const count = moodCounts[tab.id];
    setActionStatusMessage(`Showing ${count} ${tab.label.toLowerCase()} fragrances`);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => animateMoodTransition());
    }
  };

  const handleInspectNotes = (product: MenCollectionProduct): void => {
    setSpotlightId(product.id);
    setActionStatusMessage(`Inspecting olfactory notes for ${product.name}`);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => animateSpotlightSwap());
    }
  };

  const primaryCards = filteredProducts.slice(0, 4);
  const secondaryCards = filteredProducts.slice(4);
  const spotlightOrderIndex = spotlightProduct
    ? Math.max(
        0,
        products.findIndex((item) => item.id === spotlightProduct.id),
      )
    : 0;
  const formattedSignatureCount = String(products.length).padStart(2, '0');
  const formattedSpotlightNumber = String(spotlightOrderIndex + 1).padStart(2, '0');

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
        {/* Asymmetric Editorial Header + Scent-Mood Filter Tabs */}
        <div
          data-men-collection-header="true"
          className="flex items-end justify-between gap-10 border-b border-[var(--color-border-hairline)] pb-8"
        >
          <div className="max-w-[540px]">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="block h-px w-[32px] shrink-0 bg-[var(--color-accent-gold)]"
              />
              <p className="font-sans text-[12px] leading-none font-medium tracking-[0.16em] text-[var(--color-accent-gold)] uppercase tabular-nums">
                CURATED FOR HIM · {formattedSignatureCount} SIGNATURES
              </p>
            </div>
            <h2 className="mt-3 font-serif text-[48px] leading-[1.08] font-normal tracking-[-0.015em] text-[var(--color-ink-brand)]">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-3 font-sans text-[15px] leading-[1.55] font-normal text-[var(--color-ink-secondary)]">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col items-end gap-4">
            <div
              role="tablist"
              aria-label="Filter men's collection by scent mood"
              data-men-mood-tabs="true"
              className="flex items-center gap-6"
            >
              {MEN_SCENT_MOOD_TABS.map((tab) => {
                const isSelected = activeMood === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectMood(tab)}
                    className={cn(
                      'relative inline-flex min-h-[44px] cursor-pointer items-center gap-2 border-b-2 pb-1 font-sans text-[14px] leading-none tracking-[0.02em] transition-[color,border-color] duration-[250ms] ease-[var(--ease-editorial)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-border-focus)] motion-reduce:transition-none',
                      isSelected
                        ? 'border-[var(--color-accent-gold)] font-medium text-[var(--color-ink-brand)]'
                        : 'border-transparent font-normal text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-brand)]',
                    )}
                  >
                    <span>{tab.label}</span>
                    <span className="text-[12px] text-[var(--color-ink-muted)] tabular-nums">
                      {String(moodCounts[tab.id]).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}
            </div>

            {ctaLabel && ctaHref ? (
              <Link
                href={ctaHref}
                data-men-collection-cta-link="true"
                className="group/cta inline-flex min-h-[44px] items-center gap-2 font-sans text-[14px] leading-none font-medium tracking-[0.03em] text-[var(--color-ink-brand)] transition-colors duration-[250ms] ease-[var(--ease-editorial)] hover:text-[var(--color-accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-border-focus)] motion-reduce:transition-none"
              >
                <span className="underline decoration-[var(--color-accent-gold)] underline-offset-[6px]">
                  {ctaLabel}
                </span>
                <ArrowRight
                  size={15}
                  aria-hidden="true"
                  className="transition-transform duration-[250ms] ease-[var(--ease-editorial)] group-hover/cta:translate-x-1 motion-reduce:transition-none"
                />
              </Link>
            ) : null}
          </div>
        </div>

        {/* Tier 1: Editorial Split Showcase (Left Dark Atelier Spotlight + Right 2x2 Staggered Grid) */}
        <div className="mt-12 grid grid-cols-12 items-start gap-8">
          {spotlightProduct ? (
            <aside
              data-men-spotlight="true"
              aria-label={`House spotlight: ${spotlightProduct.name}`}
              className="col-span-5 border border-[var(--color-accent-gold)]/25 bg-[var(--color-surface-footer)] p-8 text-[var(--color-ink-on-dark)]"
            >
              <div data-men-spotlight-content="true">
                <div className="flex items-center justify-between gap-4 border-b border-white/15 pb-4">
                  <p className="font-sans text-[11px] leading-none font-medium tracking-[0.16em] text-[var(--color-accent-gold)] uppercase tabular-nums">
                    HOUSE SPOTLIGHT · NO. {formattedSpotlightNumber} / {formattedSignatureCount}
                  </p>
                  <p className="font-sans text-[12px] leading-none text-[var(--color-ink-on-dark-muted)]">
                    {spotlightProduct.concentration} · {spotlightProduct.longevity}
                  </p>
                </div>

                <div className="mt-5 aspect-[4/3] w-full overflow-hidden bg-[#F0F0F4]">
                  <img
                    src={spotlightProduct.imageSrc}
                    alt={spotlightProduct.imageAlt}
                    width={640}
                    height={480}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-editorial)] hover:scale-[1.03]"
                  />
                </div>

                <div className="mt-6">
                  <p className="font-sans text-[12px] leading-none tracking-[0.12em] text-[var(--color-accent-gold)] uppercase">
                    {spotlightProduct.brand}
                  </p>
                  <h3 className="mt-2 font-serif text-[32px] leading-[1.15] font-normal tracking-[-0.01em] text-white">
                    {spotlightProduct.name}
                  </h3>
                </div>

                {/* 3-Tier Olfactory Note Breakdown */}
                <dl
                  data-men-spotlight-notes="true"
                  className="mt-5 grid grid-cols-3 gap-3 border-y border-white/15 py-4"
                >
                  <div>
                    <dt className="font-sans text-[10px] leading-none font-medium tracking-[0.14em] text-[var(--color-accent-gold)] uppercase">
                      Top
                    </dt>
                    <dd className="mt-1.5 font-sans text-[13px] leading-[1.4] text-[var(--color-ink-on-dark-muted)]">
                      {spotlightProduct.notes.top}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-sans text-[10px] leading-none font-medium tracking-[0.14em] text-[var(--color-accent-gold)] uppercase">
                      Heart
                    </dt>
                    <dd className="mt-1.5 font-sans text-[13px] leading-[1.4] text-[var(--color-ink-on-dark-muted)]">
                      {spotlightProduct.notes.heart}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-sans text-[10px] leading-none font-medium tracking-[0.14em] text-[var(--color-accent-gold)] uppercase">
                      Base
                    </dt>
                    <dd className="mt-1.5 font-sans text-[13px] leading-[1.4] text-[var(--color-ink-on-dark-muted)]">
                      {spotlightProduct.notes.base}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex items-center justify-between gap-4">
                  <p className="font-sans text-[18px] leading-none font-normal text-white tabular-nums">
                    {spotlightProduct.compareAtPriceBdt ? (
                      <span className="mr-2 text-[15px] text-[var(--color-ink-on-dark-muted)]/65 line-through">
                        ৳{spotlightProduct.compareAtPriceBdt}
                      </span>
                    ) : null}
                    <span>৳{spotlightProduct.priceBdt}</span>
                  </p>

                  <div className="flex items-center gap-3">
                    <Link
                      href={`/product/${spotlightProduct.slug}`}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[4px] border border-white/25 px-4 py-2.5 font-sans text-[13px] leading-none font-normal tracking-[0.02em] text-white transition-[color,border-color,background-color] duration-[250ms] ease-[var(--ease-editorial)] hover:border-[var(--color-accent-gold)] hover:text-[var(--color-accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-gold)] motion-reduce:transition-none"
                    >
                      View Bottle
                    </Link>

                    <button
                      type="button"
                      data-spotlight-add-to-cart="true"
                      onClick={() => handleAddToCart(spotlightProduct)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-accent-gold)] px-5 py-2.5 font-sans text-[13px] leading-none font-medium tracking-[0.02em] text-[var(--color-ink-brand)] transition-[background-color,transform] duration-[250ms] ease-[var(--ease-editorial)] hover:bg-[#DFAB43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.98] motion-reduce:transition-none"
                    >
                      {addedProductId === spotlightProduct.id ? 'Added to Cart' : 'Add to Cart'}
                    </button>
                  </div>
                </div>
              </div>
            </aside>
          ) : null}

          <div
            data-men-collection-grid="true"
            className="col-span-7 grid grid-cols-2 gap-x-6 gap-y-8"
          >
            {primaryCards.map((product, index) => {
              const isSpotlighted = spotlightProduct?.id === product.id;
              return (
                <div
                  key={product.id}
                  data-men-collection-card="true"
                  className={cn(index % 2 === 1 ? 'mt-8' : undefined)}
                >
                  <ProductCard
                    product={product}
                    isFavorite={favoriteIds.has(product.id)}
                    isAdded={addedProductId === product.id}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToCart={handleAddToCart}
                  />
                  <div className="mt-1 flex items-center justify-between border-t border-[var(--color-border-hairline)] pt-2">
                    <span className="font-sans text-[11px] leading-none tracking-[0.08em] text-[var(--color-ink-muted)] uppercase">
                      {product.concentration}
                    </span>
                    <button
                      type="button"
                      data-inspect-notes-btn="true"
                      aria-pressed={isSpotlighted}
                      onClick={() => handleInspectNotes(product)}
                      className={cn(
                        'inline-flex min-h-[44px] cursor-pointer items-center font-sans text-[12px] leading-none font-medium tracking-[0.06em] uppercase transition-colors duration-[250ms] ease-[var(--ease-editorial)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] motion-reduce:transition-none',
                        isSpotlighted
                          ? 'text-[var(--color-accent-gold)]'
                          : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-accent-gold)]',
                      )}
                    >
                      {isSpotlighted ? 'In Spotlight' : 'Inspect Notes'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tier 2: Extended 4-Card Curated Row (displays products 5-8 under All Signatures) */}
        {secondaryCards.length > 0 ? (
          <div
            data-men-collection-grid-secondary="true"
            className="mt-14 grid grid-cols-4 gap-[24px] border-t border-[var(--color-border-hairline)] pt-12"
          >
            {secondaryCards.map((product) => {
              const isSpotlighted = spotlightProduct?.id === product.id;
              return (
                <div key={product.id} data-men-collection-card="true">
                  <ProductCard
                    product={product}
                    isFavorite={favoriteIds.has(product.id)}
                    isAdded={addedProductId === product.id}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToCart={handleAddToCart}
                  />
                  <div className="mt-1 flex items-center justify-between border-t border-[var(--color-border-hairline)] pt-2">
                    <span className="font-sans text-[11px] leading-none tracking-[0.08em] text-[var(--color-ink-muted)] uppercase">
                      {product.concentration}
                    </span>
                    <button
                      type="button"
                      data-inspect-notes-btn="true"
                      aria-pressed={isSpotlighted}
                      onClick={() => handleInspectNotes(product)}
                      className={cn(
                        'inline-flex min-h-[44px] cursor-pointer items-center font-sans text-[12px] leading-none font-medium tracking-[0.06em] uppercase transition-colors duration-[250ms] ease-[var(--ease-editorial)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] motion-reduce:transition-none',
                        isSpotlighted
                          ? 'text-[var(--color-accent-gold)]'
                          : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-accent-gold)]',
                      )}
                    >
                      {isSpotlighted ? 'In Spotlight' : 'Inspect Notes'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {actionStatusMessage}
      </p>
    </section>
  );
}
