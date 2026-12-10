'use client';

import * as React from 'react';
import Link from 'next/link';
import { ImageSkeletonOverlay } from '@/components/ui/skeleton';
import { useImageReady } from '@/lib/use-image-ready';
import { cn, getDiscountPercent } from '@/lib/utils';

export interface StorefrontProduct {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly brand: string;
  readonly priceBdt: number;
  readonly compareAtPriceBdt?: number;
  readonly imageSrc: string;
  readonly imageAlt: string;
  /** `false` disables Add to Cart (live catalog sold-out); omitted means available. */
  readonly inStock?: boolean;
}

export interface ProductCardProps {
  product: StorefrontProduct;
  isFavorite: boolean;
  isAdded: boolean;
  onToggleFavorite: (product: StorefrontProduct) => void;
  onAddToCart: (product: StorefrontProduct) => void;
  onCardClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  tabIndex?: number;
  mobileLayout?: 'vertical' | 'horizontal';
  noteSummary?: string | undefined;
  /**
   * Bends the image along a concave cylinder (3D carousels). The parent sets `perspective` and
   * `perspective-origin` on `[data-curve-view]` to the viewer's eye in card space.
   */
  curve?: { radiusPx: number; widthPx: number } | undefined;
  className?: string;
}

const CURVE_STRIPS = 16;

/** The image cut into vertical strips placed on a cylinder, so it bends with the carousel wall. */
function CurvedImage({
  src,
  radiusPx,
  widthPx,
}: { src: string } & NonNullable<ProductCardProps['curve']>): React.JSX.Element {
  const stripPx = widthPx / CURVE_STRIPS;
  return (
    <>
      {Array.from({ length: CURVE_STRIPS }, (_, i) => {
        const u = (i + 0.5) * stripPx - widthPx / 2;
        const angle = u / radiusPx;
        return (
          <span
            key={i}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 overflow-hidden bg-[#F0F0F4]"
            style={{
              left: i * stripPx,
              width: stripPx + 1, // 1px overlap hides seams between strips
              transform: `translate3d(${radiusPx * Math.sin(angle) - u}px, 0, ${radiusPx * (1 - Math.cos(angle))}px) rotateY(${-angle}rad)`,
            }}
          >
            <img
              src={src}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute top-0 h-full max-w-none object-cover"
              style={{ left: -i * stripPx, width: widthPx }}
            />
          </span>
        );
      })}
    </>
  );
}

/**
 * Shared editorial storefront product card adhering to DESIGN.md §4.5 & §5.1.1
 * (302:360 cool studio frame, top-right favourite micro-bloom, and responsive Add to Cart action).
 */
export function ProductCard({
  product,
  isFavorite,
  isAdded,
  onToggleFavorite,
  onAddToCart,
  onCardClick,
  tabIndex,
  mobileLayout = 'vertical',
  noteSummary,
  curve,
  className,
}: ProductCardProps): React.JSX.Element {
  const isHorizontalMobile = mobileLayout === 'horizontal';
  const isSoldOut = product.inStock === false;
  const image = useImageReady(product.imageSrc);
  const discountPercent = getDiscountPercent(product.priceBdt, product.compareAtPriceBdt);

  return (
    <article
      data-mobile-layout={mobileLayout}
      className={cn(
        'group relative flex w-full select-none',
        isHorizontalMobile ? 'flex-row items-stretch gap-3.5 sm:flex-col sm:gap-0' : 'flex-col',
        className,
      )}
    >
      <div
        className={cn(
          'relative aspect-[302/360]',
          // Bent edges must not be clipped; min-h-0 stops aspect-ratio growing to fit them.
          curve ? 'min-h-0' : 'overflow-hidden bg-[#F0F0F4]',
          isHorizontalMobile
            ? 'w-[114px] shrink-0 self-start min-[375px]:w-[128px] sm:w-full sm:self-auto'
            : 'w-full',
        )}
      >
        <Link
          href={`/product/${product.slug}`}
          {...(onCardClick ? { onClick: onCardClick } : {})}
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          draggable={false}
          {...(curve ? { 'data-curve-view': true } : {})}
          className="focus-visible:outline-focus block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
        >
          <img
            {...image.bind}
            src={product.imageSrc}
            alt={product.imageAlt}
            width={604}
            height={720}
            draggable={false}
            loading="lazy"
            decoding="async"
            className={cn(
              'ease-editorial h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]',
              curve && 'opacity-0',
            )}
          />
          {curve ? <CurvedImage src={product.imageSrc} {...curve} /> : null}
        </Link>
        <ImageSkeletonOverlay ready={image.ready} />

        {discountPercent > 0 ? (
          <span
            data-discount-badge="true"
            className="bg-badge-discount pointer-events-none absolute top-2 left-2 z-10 inline-flex items-center rounded-[2px] px-1.5 py-0.5 font-sans text-[10px] leading-none font-medium text-white tabular-nums sm:top-3 sm:left-3 sm:px-2 sm:py-1 sm:text-[11px]"
          >
            {discountPercent}% Off
          </span>
        ) : null}

        <button
          type="button"
          data-favorite-btn="true"
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remove ${product.name} from favourites`
              : `Add ${product.name} to favourites`
          }
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onToggleFavorite(product)}
          className={cn(
            'group/fav bg-surface-elevated/90 ease-editorial hover:bg-surface-elevated focus-visible:outline-focus absolute z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full backdrop-blur-[2px] transition-[transform,background-color,color,box-shadow] duration-[250ms] hover:scale-110 hover:shadow-[0_4px_12px_rgba(38,21,14,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none',
            isHorizontalMobile ? 'top-2 right-2 sm:top-3 sm:right-3' : 'top-3 right-3',
            isFavorite ? 'text-accent-gold' : 'text-primary hover:text-brand',
          )}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="18"
            viewBox="0 0 22 20"
            fill={isFavorite ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ease-editorial transition-transform duration-[250ms] group-hover/fav:scale-110 motion-reduce:transition-none"
          >
            <path d="M11 18.25C11 18.25 1.75 12.35 1.75 6.45C1.75 3.65 3.95 1.55 6.65 1.55C8.45 1.55 10.05 2.55 11 4.05C11.95 2.55 13.55 1.55 15.35 1.55C18.05 1.55 20.25 3.65 20.25 6.45C20.25 12.35 11 18.25 11 18.25Z" />
          </svg>
        </button>
      </div>

      <div
        className={cn(
          isHorizontalMobile
            ? 'flex min-w-0 flex-1 flex-col justify-between py-0.5 text-left sm:pt-4 sm:pb-1'
            : 'pt-4 pb-1 text-left',
        )}
      >
        <Link
          href={`/product/${product.slug}`}
          {...(onCardClick ? { onClick: onCardClick } : {})}
          tabIndex={-1}
          draggable={false}
          className="block focus-visible:outline-none"
        >
          <h3
            className={cn(
              'text-primary group-hover:text-brand font-sans font-normal transition-colors duration-150',
              isHorizontalMobile
                ? 'line-clamp-2 text-[15px] leading-[1.3] sm:line-clamp-1 sm:text-[17px] sm:leading-[1.35]'
                : 'line-clamp-1 text-[16px] leading-[1.35] sm:text-[17px]',
            )}
          >
            {product.name}
          </h3>
          <p
            className={cn(
              'text-primary font-sans leading-none font-normal tabular-nums',
              isHorizontalMobile
                ? 'mt-1.5 text-[14px] sm:mt-2.5 sm:text-[16px]'
                : 'mt-2 text-[15px] sm:mt-2.5 sm:text-[16px]',
            )}
          >
            {product.compareAtPriceBdt ? (
              <span className="text-secondary mr-1.5 line-through">
                ৳{product.compareAtPriceBdt}
              </span>
            ) : null}
            <span>৳{product.priceBdt}</span>
          </p>
        </Link>

        {noteSummary ? (
          <p
            className={cn(
              'text-secondary truncate font-sans tracking-[0.015em]',
              isHorizontalMobile
                ? 'sm:border-hairline/80 order-2 mt-1.5 text-[11.5px] leading-[1.35] sm:order-3 sm:mt-3 sm:border-t sm:pt-2.5 sm:text-[12px] sm:leading-[1.4]'
                : 'border-hairline/80 mt-2.5 border-t pt-2 text-[12px] leading-[1.4] sm:mt-3 sm:pt-2.5',
            )}
          >
            {noteSummary}
          </p>
        ) : null}

        <button
          type="button"
          data-add-to-cart-btn="true"
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          onPointerDown={(event) => event.stopPropagation()}
          disabled={isSoldOut}
          onClick={() => onAddToCart(product)}
          className={cn(
            'bg-brand ease-editorial hover:bg-accent-gold focus-visible:outline-focus inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[4px] px-4 py-2.5 font-sans text-[14px] leading-none font-normal tracking-[0.02em] text-white transition-[opacity,transform,background-color,border-color,color] duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] active:bg-[#B88527] motion-reduce:transition-none lg:pointer-events-none lg:translate-y-3 lg:scale-[0.98] lg:opacity-0 lg:group-focus-within:pointer-events-auto lg:group-focus-within:translate-y-0 lg:group-focus-within:scale-100 lg:group-focus-within:opacity-100 lg:group-hover:pointer-events-auto lg:group-hover:translate-y-0 lg:group-hover:scale-100 lg:group-hover:opacity-100 lg:motion-reduce:translate-y-0 lg:motion-reduce:scale-100',
            isHorizontalMobile ? 'order-3 mt-2.5 sm:order-2 sm:mt-3.5' : 'mt-3.5',
            isSoldOut &&
              'bg-surface-subtle text-muted hover:bg-surface-subtle active:bg-surface-subtle cursor-not-allowed active:scale-100',
          )}
        >
          {isSoldOut ? 'Out of Stock' : isAdded ? 'Added to Cart' : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
}
