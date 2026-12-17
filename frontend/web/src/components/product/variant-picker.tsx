'use client';

import * as React from 'react';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Box, Droplet, ShieldCheck, Truck, Zap } from 'lucide-react';
import type { ProductVariantType, VariantTypesSettings } from '@ruvlora/shared';
import { VariantInfoPanel } from '@/components/product/variant-info-panel';
import { VariantPurchaseActions } from '@/components/product/variant-purchase-actions';
import { VariantTypeTabs } from '@/components/product/variant-type-tabs';
import type { ProductDetail, ProductVariant } from '@/lib/product-details';
import { CATALOG_IMAGE_PLACEHOLDER } from '@/lib/catalog-mappers';
import { buildVariantView, getInitialVariant, variantForType } from '@/lib/variant-view';
import { cn, getDiscountPercent } from '@/lib/utils';
import { useCartStore } from '@/stores/cart-store';
import { metaCartData, trackAddToCart } from '@/lib/meta/funnel-events';
import { trackMetaEvent } from '@/lib/meta/pixel-client';

export interface VariantPickerProps {
  product: ProductDetail;
  /** Admin "Variant Types" texts (defaults when none are saved). */
  typeCopy: VariantTypesSettings;
  /** Owned by `ProductPurchaseArea` so the gallery follows it; null = the initial variant. */
  selectedVariantId: string | null;
  onSelectVariant: (variantId: string) => void;
  className?: string;
}

/**
 * Sales-focused purchase column matching `ruvlora-design/product-details.jpg`:
 * High-contrast offer badge + savings → Title → Prominent BDT price & strikethrough →
 * 1-line meta + 2 trust pills → Generous bottle size chips → Action buttons.
 */
export function VariantPicker({
  product,
  typeCopy,
  selectedVariantId,
  onSelectVariant,
  className,
}: VariantPickerProps): React.JSX.Element {
  const router = useRouter();
  const [isAdded, setIsAdded] = React.useState<boolean>(false);
  const [liveStatus, setLiveStatus] = React.useState<string>('');
  const viewedProductId = React.useRef<string | null>(null);
  const initialVariant = getInitialVariant(product);
  React.useEffect(() => {
    if (viewedProductId.current === product.id) return;
    viewedProductId.current = product.id;
    trackMetaEvent(
      'ViewContent',
      metaCartData([{ variantId: initialVariant.id, priceBdt: initialVariant.priceBdt }]),
    );
  }, [product.id, initialVariant]);
  const addItem = useCartStore((state) => state.addItem);

  const view = buildVariantView(product, selectedVariantId, typeCopy);
  const { selectedVariant } = view;
  const isOutOfStock = selectedVariant.stockQuantity <= 0;
  const isLowStock = selectedVariant.stockQuantity > 0 && selectedVariant.stockQuantity <= 5;
  const discountPercent = getDiscountPercent(
    selectedVariant.priceBdt,
    selectedVariant.compareAtPriceBdt,
  );
  const savingsBdt =
    selectedVariant.compareAtPriceBdt &&
    selectedVariant.compareAtPriceBdt > selectedVariant.priceBdt
      ? selectedVariant.compareAtPriceBdt - selectedVariant.priceBdt
      : 0;

  React.useEffect(() => {
    if (!isAdded) return;
    const timer = window.setTimeout(() => setIsAdded(false), 2200);
    return () => window.clearTimeout(timer);
  }, [isAdded]);

  const handleSelectVariant = (variant: ProductVariant): void => {
    onSelectVariant(variant.id);
    setIsAdded(false);
    setLiveStatus(buildVariantView(product, variant.id, typeCopy).liveStatus);
  };

  const handleSelectType = (type: ProductVariantType): void => {
    if (type !== view.selectedType) handleSelectVariant(variantForType(product, type));
  };

  const handleAddToCart = (): void => {
    if (isOutOfStock) return;
    // The selected variant's first image (its own, else the main images).
    const primaryImage = view.galleryImages[0];
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      concentration: product.concentrationLabel,
      sizeMl: selectedVariant.sizeMl,
      formatLabel: selectedVariant.formatLabel,
      priceBdt: selectedVariant.priceBdt,
      compareAtPriceBdt: selectedVariant.compareAtPriceBdt,
      imageSrc: primaryImage?.src ?? CATALOG_IMAGE_PLACEHOLDER,
      imageAlt: primaryImage?.alt ?? product.name,
      maxStock: selectedVariant.stockQuantity,
    });
    trackAddToCart({ variantId: selectedVariant.id, priceBdt: selectedVariant.priceBdt });
    setIsAdded(true);
    toast.success(`Added ${product.name} (${selectedVariant.sizeMl} ml) to cart.`);
  };

  const handleBuyNow = (): void => {
    if (isOutOfStock) return;
    // The selected variant's first image (its own, else the main images).
    const primaryImage = view.galleryImages[0];
    addItem(
      {
        productId: product.id,
        variantId: selectedVariant.id,
        slug: product.slug,
        name: product.name,
        brand: product.brand,
        concentration: product.concentrationLabel,
        sizeMl: selectedVariant.sizeMl,
        formatLabel: selectedVariant.formatLabel,
        priceBdt: selectedVariant.priceBdt,
        compareAtPriceBdt: selectedVariant.compareAtPriceBdt,
        imageSrc: primaryImage?.src ?? CATALOG_IMAGE_PLACEHOLDER,
        imageAlt: primaryImage?.alt ?? product.name,
        maxStock: selectedVariant.stockQuantity,
      },
      { openSidebar: false },
    );
    trackAddToCart({ variantId: selectedVariant.id, priceBdt: selectedVariant.priceBdt });
    router.push('/checkout');
  };

  return (
    <div data-variant-picker="true" className={cn('flex flex-col', className)}>
      {/* 1. Prominent Offer & Brand Row */}
      <div className="flex flex-wrap items-center gap-3">
        {discountPercent > 0 ? (
          <>
            <span
              data-pdp-offer="true"
              className="bg-badge-discount inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1 font-sans text-[12.5px] font-semibold tracking-[0.04em] text-white uppercase tabular-nums shadow-[0_2px_6px_rgba(185,43,39,0.18)]"
            >
              <Zap aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
              {discountPercent}% OFF
            </span>
            {savingsBdt > 0 ? (
              <span className="text-badge-discount font-sans text-[13px] font-semibold tabular-nums">
                Save ৳{savingsBdt.toLocaleString('en-US')}
              </span>
            ) : null}
          </>
        ) : null}

        <Link
          href={`/shop?brand=${product.brandSlug}`}
          className="text-secondary hover:text-brand focus-visible:outline-focus -my-1 inline-block py-1 font-sans text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {product.brand}
        </Link>
      </div>

      {/* 2. Title */}
      <h1 className="text-brand mt-3.5 font-serif text-[32px] leading-[1.1] font-normal tracking-[-0.01em] sm:text-[38px] lg:text-[42px]">
        {product.name}
      </h1>

      {/* 3. Prominent Price & Compare-At Offer */}
      <div className="mt-4 flex flex-wrap items-baseline gap-3 tabular-nums">
        <span
          data-variant-price="true"
          className="text-brand font-sans text-[28px] leading-none font-semibold sm:text-[32px]"
        >
          ৳ {selectedVariant.priceBdt.toLocaleString('en-US')}
        </span>
        {selectedVariant.compareAtPriceBdt &&
        selectedVariant.compareAtPriceBdt > selectedVariant.priceBdt ? (
          <span className="text-badge-discount/80 font-sans text-[19px] leading-none line-through sm:text-[21px]">
            ৳ {selectedVariant.compareAtPriceBdt.toLocaleString('en-US')}
          </span>
        ) : null}
        {view.badge ? (
          <span
            data-variant-badge="true"
            className="bg-surface-subtle text-primary inline-flex items-center gap-1.5 self-center rounded-[4px] px-3 py-1.5 font-sans text-[12px] font-medium"
          >
            {view.selectedType === 'decant' ? (
              <Droplet aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
            ) : (
              <Box aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
            )}
            {view.badge}
          </span>
        ) : null}
      </div>

      {/* 4. Quiet 1-Line Meta & 2 Minimal Trust Chips */}
      <p className="text-secondary mt-5 font-sans text-[13px] tabular-nums">
        {[
          product.categoryLabel ? `Category: ${product.categoryLabel}` : '',
          selectedVariant.sku ? `SKU: ${selectedVariant.sku}` : '',
          product.concentration,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>

      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <span className="bg-surface-subtle text-primary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-sans text-[12px]">
          <ShieldCheck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
          100% Authentic
        </span>
        <span className="bg-surface-subtle text-primary inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-sans text-[12px]">
          <Truck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5" />
          Fast BD Delivery
        </span>
      </div>

      {/* 5. Type tabs (multi-type products only), then that type's sizes */}
      <VariantTypeTabs
        types={view.types}
        selectedType={view.selectedType}
        onSelect={handleSelectType}
      />
      <div className={view.types.length > 1 ? 'mt-6' : 'mt-8'}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-brand font-sans text-[13px] font-semibold">{view.sizeHeading}</span>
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
          aria-label={`Select ${view.sizeHeading.toLowerCase()}`}
          className="mt-3 flex flex-wrap items-center gap-3"
        >
          {view.sizesForType.map((variant) => {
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
                  'ease-editorial focus-visible:outline-focus inline-flex min-h-[46px] min-w-[78px] cursor-pointer items-center justify-center rounded-[4px] border px-4 font-sans text-[13.5px] font-medium tabular-nums transition-[border-color,background-color,color] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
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

      <VariantInfoPanel standardText={view.standardText} note={view.note} />

      {/* 6. Sales CTAs */}
      <VariantPurchaseActions
        productName={product.name}
        selectedVariant={selectedVariant}
        isAdded={isAdded}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <p className="sr-only" aria-live="polite">
        {liveStatus}
      </p>
    </div>
  );
}
