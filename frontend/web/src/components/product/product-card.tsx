'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface StorefrontProduct {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly brand: string;
  readonly priceBdt: number;
  readonly compareAtPriceBdt?: number;
  readonly imageSrc: string;
  readonly imageAlt: string;
}

export interface ProductCardProps {
  product: StorefrontProduct;
  isFavorite: boolean;
  isAdded: boolean;
  onToggleFavorite: (product: StorefrontProduct) => void;
  onAddToCart: (product: StorefrontProduct) => void;
  onCardClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  tabIndex?: number;
  className?: string;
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
  className,
}: ProductCardProps): React.JSX.Element {
  return (
    <article className={cn('group relative flex w-full flex-col select-none', className)}>
      <div className="relative aspect-[302/360] w-full overflow-hidden bg-[#F0F0F4]">
        <Link
          href={`/product/${product.slug}`}
          {...(onCardClick ? { onClick: onCardClick } : {})}
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          draggable={false}
          className="block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-border-focus)]"
        >
          <img
            src={product.imageSrc}
            alt={product.imageAlt}
            width={604}
            height={720}
            draggable={false}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-editorial)] group-hover:scale-[1.03]"
          />
        </Link>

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
            'group/fav absolute top-3 right-3 z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--color-surface-elevated)]/90 backdrop-blur-[2px] transition-[transform,background-color,color,box-shadow] duration-[250ms] ease-[var(--ease-editorial)] hover:scale-110 hover:bg-[var(--color-surface-elevated)] hover:shadow-[0_4px_12px_rgba(38,21,14,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-95 motion-reduce:transition-none',
            isFavorite
              ? 'text-[var(--color-accent-gold)]'
              : 'text-[var(--color-ink-primary)] hover:text-[var(--color-ink-brand)]',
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
            className="transition-transform duration-[250ms] ease-[var(--ease-editorial)] group-hover/fav:scale-110 motion-reduce:transition-none"
          >
            <path d="M11 18.25C11 18.25 1.75 12.35 1.75 6.45C1.75 3.65 3.95 1.55 6.65 1.55C8.45 1.55 10.05 2.55 11 4.05C11.95 2.55 13.55 1.55 15.35 1.55C18.05 1.55 20.25 3.65 20.25 6.45C20.25 12.35 11 18.25 11 18.25Z" />
          </svg>
        </button>
      </div>

      <div className="pt-4 pb-1 text-left">
        <Link
          href={`/product/${product.slug}`}
          {...(onCardClick ? { onClick: onCardClick } : {})}
          tabIndex={-1}
          draggable={false}
          className="block focus-visible:outline-none"
        >
          <h3 className="line-clamp-1 font-sans text-[14px] leading-[1.35] font-normal text-[var(--color-ink-primary)] transition-colors duration-150 group-hover:text-[var(--color-ink-brand)] sm:text-[17px]">
            {product.name}
          </h3>
          <p className="mt-2 font-sans text-[13.5px] leading-none font-normal text-[var(--color-ink-primary)] tabular-nums sm:mt-2.5 sm:text-[16px]">
            <span>Tk. </span>
            {product.compareAtPriceBdt ? (
              <span className="mr-1.5 text-[var(--color-ink-secondary)] line-through">
                {product.compareAtPriceBdt}
              </span>
            ) : null}
            <span>{product.priceBdt}</span>
          </p>
        </Link>

        <button
          type="button"
          data-add-to-cart-btn="true"
          {...(tabIndex !== undefined ? { tabIndex } : {})}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onAddToCart(product)}
          className="mt-3.5 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[4px] bg-[var(--color-ink-brand)] px-2.5 py-2.5 font-sans text-[13px] leading-none font-normal tracking-[0.02em] text-white transition-[opacity,transform,background-color,border-color,color] duration-300 ease-[var(--ease-editorial)] hover:bg-[var(--color-accent-gold)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-border-focus)] active:scale-[0.98] active:bg-[#B88527] motion-reduce:transition-none sm:px-4 sm:text-[14px] lg:pointer-events-none lg:translate-y-3 lg:scale-[0.98] lg:opacity-0 lg:group-focus-within:pointer-events-auto lg:group-focus-within:translate-y-0 lg:group-focus-within:scale-100 lg:group-focus-within:opacity-100 lg:group-hover:pointer-events-auto lg:group-hover:translate-y-0 lg:group-hover:scale-100 lg:group-hover:opacity-100 lg:motion-reduce:translate-y-0 lg:motion-reduce:scale-100"
        >
          {isAdded ? 'Added to Cart' : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
}
