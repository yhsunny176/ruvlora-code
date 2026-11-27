'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, ShieldCheck, Star, Truck } from 'lucide-react';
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
 * Interactive Bottle Size / Variant Picker & Purchase Panel (`Task 4.3b`).
 * Translates `ruvlora-design/product-details.jpg` into fragrance-native UX:
 * brand house + concentration badges, ml bottle size radio selector with per-ml value,
 * and dynamic BDT price + stock updates.
 */
export function VariantPicker({ product, className }: VariantPickerProps): React.JSX.Element {
  const [selectedVariantId, setSelectedVariantId] = React.useState<string>(
    () => getInitialVariant(product).id,
  );
  const [quantity, setQuantity] = React.useState<number>(1);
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
  const perMlBdt = Math.round(selectedVariant.priceBdt / Math.max(1, selectedVariant.sizeMl));

  React.useEffect(() => {
    if (!isAdded) return;
    const timer = window.setTimeout(() => setIsAdded(false), 2200);
    return () => window.clearTimeout(timer);
  }, [isAdded]);

  const handleSelectVariant = (variant: ProductVariant): void => {
    setSelectedVariantId(variant.id);
    setQuantity((prev) =>
      variant.stockQuantity <= 0 ? 1 : Math.min(Math.max(1, prev), variant.stockQuantity),
    );
    setIsAdded(false);
    setLiveStatus(
      `Selected ${variant.sizeMl} ml ${variant.formatLabel} at ৳${variant.priceBdt.toLocaleString('en-US')}`,
    );
  };

  const handleAddToCart = (): void => {
    if (isOutOfStock) return;
    setIsAdded(true);
    setLiveStatus(
      `Added ${quantity} × ${product.name} (${selectedVariant.sizeMl} ml) to your bag.`,
    );
  };

  return (
    <div data-variant-picker="true" className={cn('flex flex-col', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/shop?brand=${product.brandSlug}`}
          className="text-accent-gold hover:text-brand focus-visible:outline-focus font-sans text-[12px] font-semibold tracking-[0.08em] uppercase transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {product.brand}
        </Link>
        <span aria-hidden="true" className="text-border-navbar">
          ·
        </span>
        <span className="border-hairline bg-surface-subtle text-primary rounded-[2px] border px-2 py-0.5 font-sans text-[11px] font-medium">
          {product.concentrationLabel}
        </span>
        {discountPercent > 0 ? (
          <span className="bg-badge-discount rounded-[2px] px-2 py-0.5 font-sans text-[11px] font-medium text-white tabular-nums">
            Save {discountPercent}%
          </span>
        ) : null}
      </div>

      <h1 className="text-brand mt-2.5 font-serif text-[30px] leading-[1.12] font-normal tracking-[-0.01em] sm:text-[36px] lg:text-[42px]">
        {product.name}
      </h1>

      <p className="text-secondary mt-2 font-sans text-[14px] leading-[1.55] sm:text-[15px]">
        {product.summaryTagline}
      </p>

      <div className="mt-3 flex items-center gap-2">
        <div className="text-accent-gold flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star key={star} className="h-3.5 w-3.5 fill-current" />
          ))}
        </div>
        <a
          href="#customer-reviews"
          className="text-secondary hover:text-brand focus-visible:outline-focus font-sans text-[12.5px] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          4.9 ({product.reviews.length} Verified Reviews)
        </a>
      </div>

      <div className="border-hairline mt-5 flex flex-wrap items-baseline justify-between gap-3 border-y py-4">
        <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
          <span
            data-variant-price="true"
            className="text-brand font-sans text-[26px] leading-none font-semibold sm:text-[30px]"
          >
            ৳ {selectedVariant.priceBdt.toLocaleString('en-US')}
          </span>
          {selectedVariant.compareAtPriceBdt &&
          selectedVariant.compareAtPriceBdt > selectedVariant.priceBdt ? (
            <span className="text-secondary font-sans text-[16px] line-through sm:text-[18px]">
              ৳ {selectedVariant.compareAtPriceBdt.toLocaleString('en-US')}
            </span>
          ) : null}
          <span className="text-secondary font-sans text-[12px]">
            (৳ {perMlBdt.toLocaleString('en-US')} / ml)
          </span>
        </div>

        <p
          data-variant-stock="true"
          className={cn(
            'inline-flex items-center gap-1.5 font-sans text-[12.5px] font-medium',
            isOutOfStock
              ? 'text-badge-discount'
              : isLowStock
                ? 'text-accent-gold'
                : 'text-[#1F7A4C]',
          )}
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>
            {isOutOfStock
              ? 'Out of Stock'
              : isLowStock
                ? `Only ${selectedVariant.stockQuantity} left`
                : 'In Stock · Ready to Ship'}
          </span>
        </p>
      </div>

      <div className="text-secondary mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12.5px]">
        <span>
          Category: <strong className="text-primary font-medium">{product.categoryLabel}</strong>
        </span>
        <span>
          For: <strong className="text-primary font-medium">{product.genderLabel}</strong>
        </span>
        <span>
          SKU:{' '}
          <strong className="text-primary font-medium tabular-nums">{selectedVariant.sku}</strong>
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="border-hairline bg-surface-subtle text-primary inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 font-sans text-[11.5px] font-medium">
          <ShieldCheck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
          100% Authentic Batch
        </span>
        <span className="border-hairline bg-surface-subtle text-primary inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 font-sans text-[11.5px] font-medium">
          <Truck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
          Fast BD Delivery (COD)
        </span>
      </div>

      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-brand font-sans text-[13px] font-semibold tracking-[0.02em] uppercase">
            Select Bottle Size
          </span>
          <span className="text-secondary font-sans text-[12px]">
            {selectedVariant.sizeMl} ml · {selectedVariant.formatLabel}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Select bottle size"
          className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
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
                  'ease-editorial focus-visible:outline-focus flex min-h-[60px] cursor-pointer flex-col items-start justify-center rounded-[4px] border px-3 py-2 text-left transition-[border-color,background-color,box-shadow] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                  isSelected
                    ? 'border-brand bg-surface-warm shadow-[0_0_0_1px_#26150E]'
                    : 'border-input-border bg-surface-elevated hover:border-brand',
                  soldOut && 'opacity-65',
                )}
              >
                <div className="flex w-full items-baseline justify-between gap-1">
                  <span className="text-brand font-sans text-[14px] font-semibold tabular-nums">
                    {variant.sizeMl} ml
                  </span>
                  <span className="text-secondary font-sans text-[11.5px] tabular-nums">
                    {soldOut ? 'Sold Out' : `৳${variant.priceBdt.toLocaleString('en-US')}`}
                  </span>
                </div>
                <span className="text-secondary mt-0.5 font-sans text-[11px]">
                  {variant.formatLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <VariantPurchaseActions
        productName={product.name}
        productSlug={product.slug}
        selectedVariant={selectedVariant}
        quantity={quantity}
        isAdded={isAdded}
        onDecreaseQty={() => setQuantity((q) => Math.max(1, q - 1))}
        onIncreaseQty={() => setQuantity((q) => Math.min(selectedVariant.stockQuantity, q + 1))}
        onAddToCart={handleAddToCart}
      />

      <p className="sr-only" aria-live="polite">
        {liveStatus}
      </p>
    </div>
  );
}
