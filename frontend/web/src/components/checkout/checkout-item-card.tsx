'use client';

import * as React from 'react';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import type { CartItem } from '@/stores/cart-store';

export interface CheckoutItemCardProps {
  item: CartItem;
  disabled?: boolean | undefined;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onRemove: (item: CartItem) => void;
}

/**
 * Checkout line-item card modeled after `ruvlora-design/checkout page.jpg`
 * with Ruvlora's `#F7F6F2` surface, fragrance bottle thumbnail, quantity stepper,
 * trash remove action, and tabular BDT pricing.
 */
export function CheckoutItemCard({
  item,
  disabled = false,
  onIncrement,
  onDecrement,
  onRemove,
}: CheckoutItemCardProps): React.JSX.Element {
  const lineTotalBdt = item.priceBdt * item.quantity;
  const lineCompareAtBdt =
    item.compareAtPriceBdt && item.compareAtPriceBdt > item.priceBdt
      ? item.compareAtPriceBdt * item.quantity
      : null;
  const isAtMinQty = item.quantity <= 1;
  const isAtMaxStock = item.quantity >= item.maxStock;

  return (
    <article
      data-checkout-item-card="true"
      className="bg-surface-subtle border-hairline flex gap-3.5 rounded-[6px] border p-3.5 sm:gap-4 sm:p-4"
    >
      <Link
        href={`/product/${item.slug}`}
        className="focus-visible:outline-focus h-[88px] w-[74px] shrink-0 overflow-hidden rounded-[4px] bg-[#F0F0F4] focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-[98px] sm:w-[84px]"
      >
        <img
          src={item.imageSrc}
          alt={item.imageAlt}
          width={168}
          height={196}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/product/${item.slug}`}
              className="text-brand hover:text-accent-gold ease-editorial focus-visible:outline-focus line-clamp-1 font-sans text-[14.5px] leading-[1.3] font-semibold transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none sm:text-[15.5px]"
            >
              {item.name}
            </Link>

            <button
              type="button"
              disabled={disabled}
              data-checkout-remove-btn="true"
              aria-label={`Remove ${item.name} (${item.sizeMl} ml) from order`}
              onClick={() => onRemove(item)}
              className="text-muted hover:text-badge-discount ease-editorial focus-visible:outline-focus -mt-1.5 -mr-1.5 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
            >
              <Trash2 aria-hidden="true" className="h-[17px] w-[17px]" />
            </button>
          </div>

          <p className="text-secondary mt-0.5 truncate font-sans text-[12.5px] leading-[1.35]">
            {item.brand} · {item.concentration}
          </p>

          <p className="text-secondary mt-0.5 font-sans text-[12.5px] leading-[1.35] tabular-nums">
            Size: {item.sizeMl} ml
            {isAtMaxStock ? (
              <span className="text-accent-gold ml-1.5 font-medium">· Max stock</span>
            ) : null}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label={`Quantity for ${item.name} (${item.sizeMl} ml)`}
            className="border-input-border bg-surface-elevated inline-flex h-[34px] items-center rounded-[4px] border"
          >
            <button
              type="button"
              data-checkout-qty-dec="true"
              disabled={disabled || isAtMinQty}
              aria-label={`Decrease quantity of ${item.name}`}
              onClick={() => onDecrement(item.id)}
              className="text-brand hover:bg-surface-subtle ease-editorial focus-visible:outline-focus inline-flex h-full w-8 cursor-pointer items-center justify-center rounded-l-[3px] transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none"
            >
              <Minus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>

            <span
              data-checkout-qty-value="true"
              className="text-brand px-2.5 font-sans text-[12.5px] leading-none font-medium whitespace-nowrap tabular-nums"
            >
              Qty {item.quantity}
            </span>

            <button
              type="button"
              data-checkout-qty-inc="true"
              disabled={disabled || isAtMaxStock}
              aria-label={`Increase quantity of ${item.name}`}
              onClick={() => onIncrement(item.id)}
              className="text-brand hover:bg-surface-subtle ease-editorial focus-visible:outline-focus inline-flex h-full w-8 cursor-pointer items-center justify-center rounded-r-[3px] transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transition-none"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-col items-end leading-none tabular-nums">
            <span
              data-checkout-line-price="true"
              className="text-brand font-sans text-[14.5px] font-semibold sm:text-[15.5px]"
            >
              BDT {lineTotalBdt.toLocaleString('en-US')}
            </span>
            {lineCompareAtBdt ? (
              <span className="text-secondary mt-1 font-sans text-[11.5px] line-through">
                BDT {lineCompareAtBdt.toLocaleString('en-US')}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
