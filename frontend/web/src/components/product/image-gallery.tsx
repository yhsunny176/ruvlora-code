'use client';

import * as React from 'react';
import type { ProductGalleryImage } from '@/lib/product-details';
import { CATALOG_IMAGE_PLACEHOLDER } from '@/lib/catalog-mappers';
import { cn } from '@/lib/utils';
import { useWishlist } from '@/lib/use-wishlist';

export interface ImageGalleryProps {
  images: readonly ProductGalleryImage[];
  productName: string;
  /** Saves the product to the wishlist from the gallery heart. */
  productId: string;
  className?: string;
}

/**
 * Unobstructed perfume studio gallery matching `ruvlora-design/product-details.jpg`:
 * pure `aspect-square` studio frame with eager LCP image, top-right favourite
 * micro-bloom toggle, and clean 4-column thumbnail selector underneath.
 */
export function ImageGallery({
  images,
  productName,
  productId,
  className,
}: ImageGalleryProps): React.JSX.Element {
  const safeImages = React.useMemo(
    () =>
      images.length > 0
        ? images
        : [
            {
              id: 'fallback',
              src: CATALOG_IMAGE_PLACEHOLDER,
              alt: `${productName} bottle`,
              caption: productName,
            },
          ],
    [images, productName],
  );

  const [activeIndex, setActiveIndex] = React.useState(0);
  const wishlist = useWishlist();
  const isFavorite = wishlist.has(productId);
  const mainImageRef = React.useRef<HTMLImageElement>(null);

  // A new image set (variant switch) starts again at the first image.
  const imageSetKey = safeImages.map((img) => img.id).join('|');
  const [shownSetKey, setShownSetKey] = React.useState(imageSetKey);
  if (shownSetKey !== imageSetKey) {
    setShownSetKey(imageSetKey);
    setActiveIndex(0);
  }

  // Short crossfade on a set change only: never on first paint (LCP) or under reduced motion.
  const firstSetKey = React.useRef(imageSetKey);
  React.useEffect(() => {
    if (imageSetKey === firstSetKey.current) return;
    firstSetKey.current = '';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    mainImageRef.current?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], {
      duration: 280,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  }, [imageSetKey]);

  const currentImage = safeImages[activeIndex] ?? safeImages[0]!;

  return (
    <div data-product-gallery="true" className={cn('flex flex-col select-none', className)}>
      {/* Unobstructed Studio Bottle Frame (LCP-safe: eager, fetchPriority=high, never opacity-0) */}
      <div className="border-hairline relative aspect-square w-full overflow-hidden rounded-[2px] border bg-[#F0F0F4]">
        <img
          ref={mainImageRef}
          src={currentImage.src}
          alt={currentImage.alt}
          width={960}
          height={960}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          draggable={false}
          className={cn(
            'ease-editorial h-full w-full object-cover transition-transform duration-500',
            activeIndex === 1 && 'scale-[1.12] object-[center_22%]',
            activeIndex === 2 && 'scale-[1.04]',
            activeIndex === 3 && 'scale-[1.08] object-[center_72%]',
          )}
        />

        {/* Top-Right Add to Favourite Micro-Bloom (DESIGN.md §5.1.1) */}
        <button
          type="button"
          data-favorite-btn="true"
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remove ${productName} from favourites`
              : `Add ${productName} to favourites`
          }
          onClick={() => void wishlist.toggle({ id: productId, name: productName })}
          className={cn(
            'group/fav bg-surface-elevated/95 ease-editorial hover:bg-surface-elevated focus-visible:outline-focus absolute top-3 right-3 z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full shadow-[0_2px_8px_rgba(38,21,14,0.08)] transition-[transform,background-color,color,box-shadow] duration-[250ms] hover:scale-110 hover:shadow-[0_4px_12px_rgba(38,21,14,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none sm:top-4 sm:right-4',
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

      {/* Clean 4-Column Thumbnail Strip */}
      <div
        role="group"
        aria-label="Product angle thumbnails"
        className="mt-3 grid grid-cols-4 gap-3"
      >
        {safeImages.map((img, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={img.id}
              type="button"
              aria-pressed={isActive}
              aria-label={`View ${img.caption}`}
              onClick={() => setActiveIndex(index)}
              className={cn(
                'ease-editorial focus-visible:outline-focus relative aspect-square cursor-pointer overflow-hidden rounded-[2px] border bg-[#F0F0F4] transition-[border-color,opacity] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                isActive
                  ? 'border-brand opacity-100'
                  : 'hover:border-input-border border-transparent opacity-75 hover:opacity-100',
              )}
            >
              <img
                src={img.src}
                alt=""
                width={200}
                height={200}
                loading="lazy"
                decoding="async"
                draggable={false}
                className={cn(
                  'h-full w-full object-cover',
                  index === 1 && 'scale-[1.15] object-[center_22%]',
                  index === 3 && 'scale-[1.1] object-[center_72%]',
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
