'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, MessageCircle, ShoppingBag } from 'lucide-react';
import type { ProductVariant } from '@/lib/product-details';
import { cn } from '@/lib/utils';

export interface VariantPurchaseActionsProps {
  productName: string;
  productSlug: string;
  selectedVariant: ProductVariant;
  isAdded: boolean;
  onAddToCart: () => void;
}

const WHATSAPP_NUMBER = '8801751832763';

/**
 * Sales-focused purchase CTA block matching `ruvlora-design/product-details.jpg`:
 * 50/50 `ADD TO CART` + `BUY NOW`, full-width `ORDER ON WHATSAPP`,
 * and one quiet nationwide COD rate line.
 */
export function VariantPurchaseActions({
  productName,
  productSlug,
  selectedVariant,
  isAdded,
  onAddToCart,
}: VariantPurchaseActionsProps): React.JSX.Element {
  const isOutOfStock = selectedVariant.stockQuantity <= 0;
  const whatsappMessage = encodeURIComponent(
    `Assalamu Alaikum Ruvlora, I would like to order:\n` +
      `• Perfume: ${productName}\n` +
      `• Size: ${selectedVariant.sizeMl} ml (${selectedVariant.formatLabel})\n` +
      `• Price: ৳${selectedVariant.priceBdt.toLocaleString('en-US')} (Cash on Delivery)`,
  );
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${whatsappMessage}`;

  return (
    <div className="mt-8">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <button
          type="button"
          data-pdp-add-to-cart="true"
          disabled={isOutOfStock}
          onClick={onAddToCart}
          className={cn(
            'ease-editorial focus-visible:outline-focus inline-flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border px-5 font-sans text-[13px] font-medium tracking-[0.04em] uppercase transition-[background-color,color,border-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
            isAdded
              ? 'border-brand bg-brand text-white'
              : 'border-brand text-brand hover:bg-brand bg-transparent hover:text-white',
          )}
        >
          {isAdded ? (
            <>
              <Check aria-hidden="true" className="h-4 w-4" />
              Added to Cart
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
            className="bg-hairline text-secondary inline-flex h-[48px] w-full cursor-not-allowed items-center justify-center rounded-[4px] px-5 font-sans text-[13px] font-medium tracking-[0.04em] uppercase"
          >
            Sold Out
          </span>
        ) : (
          <Link
            href={`/checkout?buyNow=${productSlug}&size=${selectedVariant.sizeMl}&qty=1`}
            data-pdp-buy-now="true"
            className="bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[48px] w-full items-center justify-center rounded-[4px] px-5 font-sans text-[13px] font-medium tracking-[0.04em] text-white uppercase transition-[background-color,transform] duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] motion-reduce:transition-none"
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
        className="ease-editorial focus-visible:outline-focus mt-3.5 inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-[4px] bg-[#1F7A4C] px-5 font-sans text-[13px] font-medium tracking-[0.04em] text-white uppercase transition-[background-color,transform] duration-[250ms] hover:bg-[#18633D] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.99] motion-reduce:transition-none"
      >
        <MessageCircle aria-hidden="true" className="h-4 w-4" />
        Order on WhatsApp
      </a>

      <p
        data-cod-delivery-note="true"
        className="text-secondary mt-4 text-center font-sans text-[12px] tabular-nums"
      >
        Cash on Delivery nationwide · Inside Dhaka ৳80 · Outside Dhaka ৳150
      </p>
    </div>
  );
}
