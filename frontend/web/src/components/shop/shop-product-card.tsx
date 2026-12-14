'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingCart } from 'lucide-react';
import type { StorefrontProduct } from '@/components/product/product-card';
import { ImageSkeletonOverlay } from '@/components/ui/skeleton';
import { useImageReady } from '@/lib/use-image-ready';
import { cn, getDiscountPercent } from '@/lib/utils';
import { buildCardCartItemInput, useCartStore } from '@/stores/cart-store';
import { trackAddToCart } from '@/lib/meta/funnel-events';

/** Fields the card needs; satisfied by live `CatalogListItem`. */
export interface ShopCardProduct extends StorefrontProduct {
  readonly concentration: string;
  readonly defaultSizeMl: number;
  /** `false` disables the cart actions; omitted means available. */
  readonly inStock?: boolean;
}

export interface ShopProductCardProps<P extends ShopCardProduct = ShopCardProduct> {
  product: P;
  isFavorite: boolean;
  onToggleFavorite: (product: P) => void;
  onAddToCart: (product: P) => void;
  className?: string;
}

/**
 * `/shop` catalog product card matching `ruvlora-design/shop.jpg`
 * (top-left discount badge, top-right favourite micro-bloom, BDT pricing,
 * outlined cart icon button + solid gold `Buy Now` CTA).
 */
export function ShopProductCard<P extends ShopCardProduct>({
  product,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  className,
}: ShopProductCardProps<P>): React.JSX.Element {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);
  const discountPercent = getDiscountPercent(product.priceBdt, product.compareAtPriceBdt);
  const isSoldOut = product.inStock === false;
  const image = useImageReady(product.imageSrc);

  const handleBuyNow = (): void => {
    const cartInput = buildCardCartItemInput(product);
    addItem(cartInput, { openSidebar: false });
    trackAddToCart(cartInput);
    router.push('/checkout');
  };

  return (
    <article
      data-shop-product-card="true"
      className={cn('group flex flex-col select-none', className)}
    >
      {/* Square/Editorial Cool Studio Image Frame */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2px] bg-[#F0F0F4] sm:aspect-[302/320]">
        <Link
          href={`/product/${product.slug}`}
          draggable={false}
          className="focus-visible:outline-focus block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
        >
          <img
            {...image.bind}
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
        <ImageSkeletonOverlay ready={image.ready} />

        {/* Top-Left Discount Badge */}
        {discountPercent > 0 ? (
          <span
            data-discount-badge="true"
            className="bg-badge-discount pointer-events-none absolute top-2 left-2 z-10 inline-flex items-center rounded-[2px] px-1.5 py-0.5 font-sans text-[10px] leading-none font-medium text-white tabular-nums sm:top-2.5 sm:left-2.5 sm:px-2 sm:py-1 sm:text-[11px]"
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
            'group/fav bg-surface-elevated/95 ease-editorial hover:bg-surface-elevated focus-visible:outline-focus absolute top-2 right-2 z-20 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full shadow-[0_1px_4px_rgba(38,21,14,0.08)] transition-[transform,background-color,color,box-shadow] duration-[250ms] hover:scale-110 hover:shadow-[0_4px_12px_rgba(38,21,14,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none sm:top-2.5 sm:right-2.5 sm:h-9 sm:w-9',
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
      <div className="pt-2.5 sm:pt-3.5">
        <Link
          href={`/product/${product.slug}`}
          className="focus-visible:outline-focus block rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <h3 className="text-brand group-hover:text-accent-gold line-clamp-2 min-h-[36px] font-sans text-[13px] leading-[1.35] font-medium transition-colors duration-150 sm:min-h-[40px] sm:text-[14.5px]">
            {product.name}
          </h3>
        </Link>

        <p className="text-secondary mt-1 truncate font-sans text-[11px] leading-[1.3] sm:text-[12px]">
          <span className="sm:hidden">
            {product.concentration} · {product.defaultSizeMl} ml
          </span>
          <span className="hidden sm:inline">
            {product.brand} · {product.concentration} · {product.defaultSizeMl} ml
          </span>
        </p>

        <p className="mt-1.5 flex items-baseline gap-1.5 font-sans leading-none tabular-nums sm:mt-2 sm:gap-2">
          <span className="text-brand text-[13.5px] font-semibold sm:text-[15px]">
            ৳ {product.priceBdt.toLocaleString('en-US')}
          </span>
          {product.compareAtPriceBdt && product.compareAtPriceBdt > product.priceBdt ? (
            <span className="text-secondary text-[12px] font-normal line-through sm:text-[13.5px]">
              {product.compareAtPriceBdt.toLocaleString('en-US')}
            </span>
          ) : null}
        </p>
      </div>

      {/* Dual Action Row: Outlined Gold Cart Icon + Solid Gold Buy Now */}
      <div className="mt-2.5 flex items-center gap-1.5 sm:mt-3 sm:gap-2">
        <button
          type="button"
          data-shop-add-to-cart="true"
          aria-label={isSoldOut ? `${product.name} is out of stock` : `Add ${product.name} to cart`}
          disabled={isSoldOut}
          onClick={() => onAddToCart(product)}
          className="disabled:border-hairline disabled:text-muted ease-editorial focus-visible:outline-focus border-accent-gold text-accent-gold hover:bg-accent-gold inline-flex h-[38px] w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border transition-[background-color,color,border-color,transform] duration-[250ms] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 disabled:cursor-not-allowed disabled:hover:bg-transparent motion-reduce:transition-none sm:h-[40px] sm:w-[44px]"
        >
          <ShoppingCart aria-hidden="true" className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleBuyNow}
          disabled={isSoldOut}
          data-shop-buy-now="true"
          className="disabled:bg-surface-subtle disabled:text-muted disabled:hover:bg-surface-subtle bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[38px] flex-1 cursor-pointer items-center justify-center rounded-[4px] px-2 font-sans text-[12px] leading-none font-medium whitespace-nowrap text-white transition-[background-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] disabled:cursor-not-allowed motion-reduce:transition-none sm:h-[40px] sm:px-4 sm:text-[13px]"
        >
          {isSoldOut ? 'Out of Stock' : 'Buy Now'}
        </button>
      </div>
    </article>
  );
}
