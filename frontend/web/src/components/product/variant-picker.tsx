'use client';

import * as React from 'react';
import Link from 'next/link';
import { ShieldCheck, Truck } from 'lucide-react';
import { VariantPurchaseActions } from '@/components/product/variant-purchase-actions';
import type { ProductDetail, ProductVariant } from '@/lib/product-details';
import { getDiscountPercent } from '@/lib/shop-catalog';
import { cn } from '@/lib/utils';

export interface VariantPickerProps {
  product: ProductDetail;
  className?: string;
}

function getInitialVariant(product: ProductDetail): ProductVariant {
  const defaultMatch = product.variants.find((v) => v.sizeMl === product.defaultSizeMl);
  if (defaultMatch && defaultMatch.stockQuantity > 0) {
    return defaultMatch;
  }
  const firstInStock = product.variants.find((v) => v.stockQuantity > 0);
  return firstInStock ?? defaultMatch ?? product.variants[0]!;
}

/**
 * Distilled, sales-focused purchase column matching `ruvlora-design/product-details.jpg`:
 * Offer + brand → Title → Prominent BDT price & strikethrough → 1-line meta + 2 trust pills →
 * Clean horizontal bottle size chips → Add to Cart / Buy Now / WhatsApp.
 */
export function VariantPicker({ product, className }: VariantPickerProps): React.JSX.Element {
  const [selectedVariantId, setSelectedVariantId] = React.useState<string>(
    () => getInitialVariant(product).id,
  );
  const [isAdded, setIsAdded] = React.useState<boolean>(false);
  const [liveStatus, setLiveStatus] = React.useState<string>('');

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0]!;
  const isOutOfStock = selectedVariant.stockQuantity <= 0;
  const isLowStock = selectedVariant.stockQuantity > 0 && selectedVariant.stockQuantity <= 5;
  const discountPercent = getDiscountPercent(
    selectedVariant.priceBdt,
    selectedVariant.compareAtPriceBdt,
  );

  React.useEffect(() => {
    if (!isAdded) return;
    const timer = window.setTimeout(() => setIsAdded(false), 2200);
    return () => window.clearTimeout(timer);
  }, [isAdded]);

  const handleSelectVariant = (variant: ProductVariant): void => {
    setSelectedVariantId(variant.id);
    setIsAdded(false);
    setLiveStatus(
      `Selected ${variant.sizeMl} ml ${variant.formatLabel} at ৳${variant.priceBdt.toLocaleString('en-US')}`,
    );
  };

  const handleAddToCart = (): void => {
    if (isOutOfStock) return;
    setIsAdded(true);
    setLiveStatus(`Added ${product.name} (${selectedVariant.sizeMl} ml) to cart.`);
  };

  return (
    <div data-variant-picker="true" className={cn('flex flex-col', className)}>
      {/* 1. Offer + Brand House */}
      <div className="flex flex-wrap items-center gap-3">
        {discountPercent > 0 ? (
          <span
            data-pdp-offer="true"
            className="text-badge-discount font-sans text-[13px] font-medium tabular-nums"
          >
            {discountPercent}% Off
          </span>
        ) : null}
        <Link
          href={`/shop?brand=${product.brandSlug}`}
          className="text-secondary hover:text-brand focus-visible:outline-focus font-sans text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {product.brand}
        </Link>
      </div>

      {/* 2. Title */}
      <h1 className="text-brand mt-2 font-serif text-[32px] leading-[1.1] font-normal tracking-[-0.01em] sm:text-[38px] lg:text-[42px]">
        {product.name}
      </h1>

      {/* 3. Prominent Price & Compare-At Offer */}
      <div className="mt-3.5 flex flex-wrap items-baseline gap-2.5 tabular-nums">
        <span
          data-variant-price="true"
          className="text-brand font-sans text-[26px] leading-none font-semibold sm:text-[30px]"
        >
          ৳ {selectedVariant.priceBdt.toLocaleString('en-US')}
        </span>
        {selectedVariant.compareAtPriceBdt &&
        selectedVariant.compareAtPriceBdt > selectedVariant.priceBdt ? (
          <span className="text-badge-discount/80 font-sans text-[18px] leading-none line-through sm:text-[20px]">
            ৳ {selectedVariant.compareAtPriceBdt.toLocaleString('en-US')}
          </span>
        ) : null}
      </div>

      {/* 4. Quiet 1-Line Meta & 2 Minimal Trust Chips */}
      <p className="text-secondary mt-3.5 font-sans text-[12.5px] tabular-nums">
        Category: {product.categoryLabel} · SKU: {selectedVariant.sku} · {product.concentration}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="bg-surface-subtle text-primary inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 font-sans text-[12px]">
          <ShieldCheck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
          100% Authentic
        </span>
        <span className="bg-surface-subtle text-primary inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 font-sans text-[12px]">
          <Truck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
          Fast BD Delivery
        </span>
      </div>

      {/* 5. Clean Horizontal Bottle Size Selector */}
      <div className="mt-7">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-brand font-sans text-[13px] font-semibold">Size</span>
          <span
            data-variant-stock="true"
            className={cn(
              'inline-flex items-center gap-1.5 font-sans text-[12px] font-medium',
              isOutOfStock
                ? 'text-badge-discount'
                : isLowStock
                  ? 'text-accent-gold'
                  : 'text-[#1F7A4C]',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isOutOfStock ? 'bg-badge-discount' : isLowStock ? 'bg-accent-gold' : 'bg-[#1F7A4C]',
              )}
            />
            {isOutOfStock
              ? 'Sold Out'
              : isLowStock
                ? `Only ${selectedVariant.stockQuantity} left`
                : 'In Stock'}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Select bottle size"
          className="mt-2.5 flex flex-wrap items-center gap-2.5"
        >
          {product.variants.map((variant) => {
            const isSelected = variant.id === selectedVariant.id;
            const soldOut = variant.stockQuantity <= 0;
            return (
              <button
                key={variant.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-variant-option={variant.sizeMl}
                onClick={() => handleSelectVariant(variant)}
                className={cn(
                  'ease-editorial focus-visible:outline-focus inline-flex min-h-[44px] min-w-[72px] cursor-pointer items-center justify-center rounded-[4px] border px-3.5 font-sans text-[13.5px] font-medium tabular-nums transition-[border-color,background-color,color] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                  isSelected
                    ? 'border-brand bg-brand text-white'
                    : 'border-input-border bg-surface-elevated text-brand hover:border-brand',
                  soldOut && !isSelected && 'text-secondary line-through opacity-60',
                )}
              >
                {variant.sizeMl} ml
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Sales CTAs */}
      <VariantPurchaseActions
        productName={product.name}
        productSlug={product.slug}
        selectedVariant={selectedVariant}
        isAdded={isAdded}
        onAddToCart={handleAddToCart}
      />

      <p className="sr-only" aria-live="polite">
        {liveStatus}
      </p>
    </div>
  );
}
