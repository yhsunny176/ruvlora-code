'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, MessageCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import type { ProductVariant } from '@/lib/product-details';
import { cn } from '@/lib/utils';

export interface VariantPurchaseActionsProps {
  productName: string;
  productSlug: string;
  selectedVariant: ProductVariant;
  quantity: number;
  isAdded: boolean;
  onDecreaseQty: () => void;
  onIncreaseQty: () => void;
  onAddToCart: () => void;
}

const WHATSAPP_NUMBER = '8801751832763';

/**
 * Quantity stepper, Add to Cart, Buy Now, WhatsApp Order, and Bangladesh COD
 * delivery rates panel for `VariantPicker`.
 */
export function VariantPurchaseActions({
  productName,
  productSlug,
  selectedVariant,
  quantity,
  isAdded,
  onDecreaseQty,
  onIncreaseQty,
  onAddToCart,
}: VariantPurchaseActionsProps): React.JSX.Element {
  const isOutOfStock = selectedVariant.stockQuantity <= 0;
  const totalBdt = selectedVariant.priceBdt * quantity;
  const whatsappMessage = encodeURIComponent(
    `Assalamu Alaikum Ruvlora, I would like to order:\n` +
      `• Perfume: ${productName}\n` +
      `• Size: ${selectedVariant.sizeMl} ml (${selectedVariant.formatLabel})\n` +
      `• Quantity: ${quantity}\n` +
      `• Subtotal: ৳${totalBdt.toLocaleString('en-US')} (Cash on Delivery)`,
  );
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${whatsappMessage}`;

  return (
    <>
      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
        <div
          aria-label="Quantity selector"
          className="border-input-border bg-surface-elevated inline-flex h-[48px] items-center justify-between rounded-[4px] border px-1 sm:w-[132px] sm:shrink-0"
        >
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={isOutOfStock || quantity <= 1}
            onClick={onDecreaseQty}
            className="text-brand hover:bg-surface-subtle focus-visible:outline-focus inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[2px] transition-colors duration-150 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus aria-hidden="true" className="h-4 w-4" />
          </button>
          <span
            data-variant-qty="true"
            className="text-brand font-sans text-[14px] font-semibold tabular-nums"
          >
            {quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={isOutOfStock || quantity >= selectedVariant.stockQuantity}
            onClick={onIncreaseQty}
            className="text-brand hover:bg-surface-subtle focus-visible:outline-focus inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[2px] transition-colors duration-150 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          data-pdp-add-to-cart="true"
          disabled={isOutOfStock}
          onClick={onAddToCart}
          className={cn(
            'ease-editorial focus-visible:outline-focus inline-flex h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-5 font-sans text-[14px] font-medium tracking-[0.02em] transition-[background-color,color,border-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
            isAdded
              ? 'border-brand bg-brand text-white'
              : 'border-brand text-brand hover:bg-brand bg-transparent hover:text-white',
          )}
        >
          {isAdded ? (
            <>
              <Check aria-hidden="true" className="h-4 w-4" />
              Added to Bag
            </>
          ) : (
            <>
              <ShoppingBag aria-hidden="true" className="h-4 w-4" />
              Add to Cart
            </>
          )}
        </button>

        {isOutOfStock ? (
          <span
            aria-disabled="true"
            className="bg-hairline text-secondary inline-flex h-[48px] flex-1 cursor-not-allowed items-center justify-center rounded-[4px] px-5 font-sans text-[14px] font-medium tracking-[0.02em]"
          >
            Unavailable
          </span>
        ) : (
          <Link
            href={`/checkout?buyNow=${productSlug}&size=${selectedVariant.sizeMl}&qty=${quantity}`}
            data-pdp-buy-now="true"
            className="bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[48px] flex-1 items-center justify-center rounded-[4px] px-5 font-sans text-[14px] font-medium tracking-[0.02em] text-white transition-[background-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] motion-reduce:transition-none"
          >
            Buy Now
          </Link>
        )}
      </div>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        data-pdp-whatsapp="true"
        className="ease-editorial focus-visible:outline-focus mt-2.5 inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-[4px] bg-[#1F7A4C] px-5 font-sans text-[14px] font-medium tracking-[0.02em] text-white transition-[background-color,transform] duration-[250ms] hover:bg-[#18633D] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] motion-reduce:transition-none"
      >
        <MessageCircle aria-hidden="true" className="h-4 w-4" />
        Order on WhatsApp
      </a>

      <div
        data-cod-delivery-box="true"
        className="border-hairline bg-surface-subtle mt-5 rounded-[4px] border p-4"
      >
        <p className="text-brand font-sans text-[12px] font-semibold tracking-[0.04em] uppercase">
          Bangladesh Cash on Delivery Rates
        </p>
        <div className="text-secondary mt-2 grid grid-cols-3 gap-2 font-sans text-[12px] tabular-nums">
          <div>
            <span className="text-primary block font-medium">Inside Dhaka</span>
            <span>৳80 · 24–48h</span>
          </div>
          <div>
            <span className="text-primary block font-medium">Sub-Dhaka</span>
            <span>৳120 · 2–3 days</span>
          </div>
          <div>
            <span className="text-primary block font-medium">Outside Dhaka</span>
            <span>৳150 · 3–4 days</span>
          </div>
        </div>
      </div>
    </>
  );
}
