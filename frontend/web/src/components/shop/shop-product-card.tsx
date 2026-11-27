'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, ShoppingCart } from 'lucide-react';
import { getDiscountPercent, type ShopProduct } from '@/lib/shop-catalog';
import { cn } from '@/lib/utils';

export interface ShopProductCardProps {
  product: ShopProduct;
  isFavorite: boolean;
  isAdded: boolean;
  onToggleFavorite: (product: ShopProduct) => void;
  onAddToCart: (product: ShopProduct) => void;
  className?: string;
}

/**
 * `/shop` catalog product card matching `ruvlora-design/shop.jpg`
 * (top-left discount badge, top-right favourite micro-bloom, BDT pricing,
 * outlined cart icon button + solid gold `Buy Now` CTA).
 */
export function ShopProductCard({
  product,
  isFavorite,
  isAdded,
  onToggleFavorite,
  onAddToCart,
  className,
}: ShopProductCardProps): React.JSX.Element {
  const discountPercent = getDiscountPercent(product.priceBdt, product.compareAtPriceBdt);

  return (
    <article
      data-shop-product-card="true"
      className={cn('group flex flex-col select-none', className)}
    >
      {/* Square/Editorial Cool Studio Image Frame */}
      <div className="relative aspect-[302/320] w-full overflow-hidden rounded-[2px] bg-[#F0F0F4]">
        <Link
          href={`/product/${product.slug}`}
          draggable={false}
          className="focus-visible:outline-focus block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
        >
          <img
            src={product.imageSrc}
            alt={product.imageAlt}
            width={604}
            height={640}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="ease-editorial h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Top-Left Discount Badge */}
        {discountPercent > 0 ? (
          <span
            data-discount-badge="true"
            className="bg-badge-discount pointer-events-none absolute top-2.5 left-2.5 z-10 inline-flex items-center rounded-[2px] px-2 py-1 font-sans text-[11px] leading-none font-medium text-white tabular-nums"
          >
            {discountPercent}% Off
          </span>
        ) : null}

        {/* Top-Right Favourite Heart Toggle (DESIGN.md §5.1.1) */}
        <button
          type="button"
          data-favorite-btn="true"
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remove ${product.name} from favourites`
              : `Add ${product.name} to favourites`
          }
          onClick={() => onToggleFavorite(product)}
          className={cn(
            'group/fav bg-surface-elevated/95 ease-editorial hover:bg-surface-elevated focus-visible:outline-focus absolute top-2.5 right-2.5 z-20 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full shadow-[0_1px_4px_rgba(38,21,14,0.08)] transition-[transform,background-color,color,box-shadow] duration-[250ms] hover:scale-110 hover:shadow-[0_4px_12px_rgba(38,21,14,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none',
            isFavorite ? 'text-accent-gold' : 'text-primary hover:text-brand',
          )}
        >
          <svg
            aria-hidden="true"
            width="18"
            height="16"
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

      {/* Product Info */}
      <div className="pt-3.5">
        <Link
          href={`/product/${product.slug}`}
          className="focus-visible:outline-focus block rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <h3 className="text-brand group-hover:text-accent-gold line-clamp-2 min-h-[40px] font-sans text-[14.5px] leading-[1.35] font-medium transition-colors duration-150">
            {product.name}
          </h3>
        </Link>

        <p className="text-secondary mt-1 truncate font-sans text-[12px] leading-[1.3]">
          {product.brand} · {product.concentration} · {product.defaultSizeMl} ml
        </p>

        <p className="mt-2 flex items-baseline gap-2 font-sans leading-none tabular-nums">
          <span className="text-brand text-[15px] font-semibold">
            ৳ {product.priceBdt.toLocaleString('en-US')}
          </span>
          {product.compareAtPriceBdt && product.compareAtPriceBdt > product.priceBdt ? (
            <span className="text-secondary text-[13.5px] font-normal line-through">
              {product.compareAtPriceBdt.toLocaleString('en-US')}
            </span>
          ) : null}
        </p>
      </div>

      {/* Dual Action Row: Outlined Gold Cart Icon + Solid Gold Buy Now */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          data-shop-add-to-cart="true"
          aria-label={isAdded ? `Added ${product.name} to cart` : `Add ${product.name} to cart`}
          onClick={() => onAddToCart(product)}
          className={cn(
            'ease-editorial focus-visible:outline-focus inline-flex h-[40px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border transition-[background-color,color,border-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none',
            isAdded
              ? 'border-brand bg-brand text-white'
              : 'border-accent-gold text-accent-gold hover:bg-accent-gold hover:text-white',
          )}
        >
          {isAdded ? (
            <Check aria-hidden="true" className="h-4 w-4" />
          ) : (
            <ShoppingCart aria-hidden="true" className="h-4 w-4" />
          )}
        </button>

        <Link
          href={`/checkout?buyNow=${product.slug}`}
          data-shop-buy-now="true"
          className="bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[40px] flex-1 items-center justify-center rounded-[4px] px-4 font-sans text-[13px] leading-none font-medium text-white transition-[background-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] motion-reduce:transition-none"
        >
          Buy Now
        </Link>
      </div>
    </article>
  );
}
