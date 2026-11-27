'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ProductGalleryImage } from '@/lib/product-details';
import { cn } from '@/lib/utils';

export interface ImageGalleryProps {
  images: readonly ProductGalleryImage[];
  productName: string;
  discountPercent?: number;
  className?: string;
}

/**
 * Responsive perfume photography gallery (`Task 4.3a`) with eager LCP hero frame,
 * discount badge, DESIGN.md §5.1.1 favourite micro-bloom toggle, prev/next controls,
 * and 4-thumbnail selector strip.
 */
export function ImageGallery({
  images,
  productName,
  discountPercent = 0,
  className,
}: ImageGalleryProps): React.JSX.Element {
  const safeImages = React.useMemo(
    () =>
      images.length > 0
        ? images
        : [
            {
              id: 'fallback',
              src: '/products/product-luquid-brun-french-avenue.webp',
              alt: `${productName} bottle`,
              caption: productName,
            },
          ],
    [images, productName],
  );

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isFavorite, setIsFavorite] = React.useState(false);

  const currentImage = safeImages[activeIndex] ?? safeImages[0]!;
  const totalImages = safeImages.length;

  const handlePrev = (): void => {
    setActiveIndex((prev) => (prev - 1 + totalImages) % totalImages);
  };

  const handleNext = (): void => {
    setActiveIndex((prev) => (prev + 1) % totalImages);
  };

  return (
    <div data-product-gallery="true" className={cn('flex flex-col select-none', className)}>
      {/* Main Studio Frame (LCP-safe: eager, fetchPriority=high, never opacity-0) */}
      <div className="group border-hairline relative aspect-[4/5] w-full overflow-hidden rounded-[2px] border bg-[#F0F0F4] sm:aspect-square">
        <img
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

        {/* Top-Left Discount Badge */}
        {discountPercent > 0 ? (
          <span
            data-gallery-discount="true"
            className="bg-badge-discount pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center rounded-[2px] px-2.5 py-1 font-sans text-[11px] leading-none font-medium text-white tabular-nums sm:top-4 sm:left-4 sm:text-[12px]"
          >
            {discountPercent}% Off
          </span>
        ) : null}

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
          onClick={() => setIsFavorite((prev) => !prev)}
          className={cn(
            'group/fav bg-surface-elevated/95 ease-editorial hover:bg-surface-elevated focus-visible:outline-focus absolute top-3 right-3 z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full shadow-[0_2px_8px_rgba(38,21,14,0.08)] backdrop-blur-[2px] transition-[transform,background-color,color,box-shadow] duration-[250ms] hover:scale-110 hover:shadow-[0_4px_12px_rgba(38,21,14,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none sm:top-4 sm:right-4 sm:h-11 sm:w-11',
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

        {/* Prev / Next Overlay Controls (44x44 touch targets) */}
        {totalImages > 1 ? (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous product image"
              className="bg-surface-elevated/90 text-brand hover:bg-surface-elevated ease-editorial focus-visible:outline-focus absolute top-1/2 left-2.5 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full shadow-[0_2px_8px_rgba(38,21,14,0.1)] transition-[opacity,transform,background-color] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none sm:left-3.5 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next product image"
              className="bg-surface-elevated/90 text-brand hover:bg-surface-elevated ease-editorial focus-visible:outline-focus absolute top-1/2 right-2.5 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full shadow-[0_2px_8px_rgba(38,21,14,0.1)] transition-[opacity,transform,background-color] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95 motion-reduce:transition-none sm:right-3.5 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100"
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
          </>
        ) : null}

        {/* Bottom Caption & Counter */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-2 bg-gradient-to-t from-[#26150E]/55 via-[#26150E]/20 to-transparent px-3.5 pt-8 pb-3 text-white sm:px-4">
          <span className="truncate font-sans text-[11.5px] font-medium tracking-[0.01em] sm:text-[12px]">
            {currentImage.caption}
          </span>
          <span className="shrink-0 font-sans text-[11px] font-medium tabular-nums opacity-90">
            {activeIndex + 1} / {totalImages}
          </span>
        </div>
      </div>

      {/* Thumbnail Strip */}
      <div
        role="group"
        aria-label="Product angle thumbnails"
        className="mt-3 grid grid-cols-4 gap-2.5 sm:mt-3.5 sm:gap-3"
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
                'ease-editorial focus-visible:outline-focus relative aspect-square cursor-pointer overflow-hidden rounded-[2px] border bg-[#F0F0F4] transition-[border-color,box-shadow,opacity] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                isActive
                  ? 'border-accent-gold ring-accent-gold opacity-100 ring-1'
                  : 'border-hairline hover:border-input-border opacity-75 hover:opacity-100',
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
