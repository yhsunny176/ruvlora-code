'use client';

import * as React from 'react';
import Link from 'next/link';
import { ShopProductCard } from '@/components/shop/shop-product-card';
import type { ShopProduct } from '@/lib/shop-catalog';
import { cn } from '@/lib/utils';
import { buildCardCartItemInput, useCartStore } from '@/stores/cart-store';

export interface SimilarProductsProps {
  products: readonly ShopProduct[];
  categoryHref: string;
  className?: string;
}

/**
 * "Similar Perfumes You May Like" 4-column editorial shelf reusing `ShopProductCard`
 * (`ruvlora-design/product-details.jpg` bottom strip).
 */
export function SimilarProducts({
  products,
  categoryHref,
  className,
}: SimilarProductsProps): React.JSX.Element | null {
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => new Set());
  const [addedIds, setAddedIds] = React.useState<Set<string>>(() => new Set());
  const addItem = useCartStore((state) => state.addItem);

  if (products.length === 0) {
    return null;
  }

  const handleToggleFavorite = (product: ShopProduct): void => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(product.id)) {
        next.delete(product.id);
      } else {
        next.add(product.id);
      }
      return next;
    });
  };

  const handleAddToCart = (product: ShopProduct): void => {
    addItem(buildCardCartItemInput(product));
    setAddedIds((prev) => {
      const next = new Set(prev);
      next.add(product.id);
      return next;
    });
    window.setTimeout(() => {
      setAddedIds((prev) => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
    }, 1800);
  };

  return (
    <section
      data-pdp-similar="true"
      aria-labelledby="similar-fragrances-heading"
      className={cn('border-hairline border-t pt-14 pb-20 sm:pt-16 sm:pb-24', className)}
    >
      <div className="mx-auto w-full max-w-[1440px] px-3 sm:px-6 md:px-8 lg:px-12 xl:px-20">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2
            id="similar-fragrances-heading"
            className="text-brand font-serif text-[26px] leading-[1.15] font-normal sm:text-[30px]"
          >
            Similar Perfumes You May Like
          </h2>
          <Link
            href={categoryHref}
            className="text-brand hover:text-accent-gold focus-visible:outline-focus font-sans text-[13.5px] font-medium underline underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            View All
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8 lg:grid-cols-4">
          {products.map((item) => (
            <div key={item.id} data-pdp-similar-card="true">
              <ShopProductCard
                product={item}
                isFavorite={favoriteIds.has(item.id)}
                isAdded={addedIds.has(item.id)}
                onToggleFavorite={handleToggleFavorite}
                onAddToCart={handleAddToCart}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
