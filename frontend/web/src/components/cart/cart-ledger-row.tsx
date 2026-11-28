'use client';

import * as React from 'react';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import type { CartItem } from '@/stores/cart-store';

export interface CartLedgerRowProps {
  item: CartItem;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onRemove: (item: CartItem) => void;
}

/**
 * Hairline-ruled line-item row for the `/cart` editorial ledger.
 * Renders a 4-column ledger row on `md+` (`Fragrance`, `Unit Price`, `Quantity`, `Total`)
 * and a clean horizontal split card on mobile (`< md`) with touch-safe controls.
 */
export function CartLedgerRow({
  item,
  onIncrement,
  onDecrement,
  onRemove,
}: CartLedgerRowProps): React.JSX.Element {
  const lineTotalBdt = item.priceBdt * item.quantity;
  const lineCompareAtBdt =
    item.compareAtPriceBdt && item.compareAtPriceBdt > item.priceBdt
      ? item.compareAtPriceBdt * item.quantity
      : null;
  const lineSavingsBdt = lineCompareAtBdt ? lineCompareAtBdt - lineTotalBdt : 0;
  const hasUnitDiscount = Boolean(item.compareAtPriceBdt && item.compareAtPriceBdt > item.priceBdt);
  const isAtMinQty = item.quantity <= 1;
  const isAtMaxStock = item.quantity >= item.maxStock;

  return (
    <article
      data-cart-ledger-row="true"
      className="border-hairline hover:bg-surface-subtle/45 border-b transition-colors duration-150 motion-reduce:transition-none"
    >
      <div className="py-5 sm:py-6 md:grid md:grid-cols-[minmax(0,1fr)_116px_136px_124px] md:items-center md:gap-4 lg:grid-cols-[minmax(0,1fr)_112px_132px_120px] xl:grid-cols-[minmax(0,1fr)_124px_144px_132px]">
        {/* Column 1: Fragrance Portrait & Metadata (Mobile holds full split) */}
        <div className="flex gap-3.5 sm:gap-4">
          <Link
            href={`/product/${item.slug}`}
            className="focus-visible:outline-focus h-[104px] w-[86px] shrink-0 overflow-hidden rounded-[2px] bg-[#F0F0F4] focus-visible:outline-2 focus-visible:outline-offset-2 sm:h-[112px] sm:w-[94px]"
          >
            <img
              src={item.imageSrc}
              alt={item.imageAlt}
              width={188}
              height={224}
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
                  className="text-brand hover:text-accent-gold focus-visible:outline-focus line-clamp-2 font-sans text-[14.5px] leading-[1.35] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-[15.5px]"
                >
                  {item.name}
                </Link>

                {/* Mobile icon remove trigger */}
                <button
                  type="button"
                  data-cart-row-remove-mobile="true"
                  aria-label={`Remove ${item.name} (${item.sizeMl} ml) from bag`}
                  onClick={() => onRemove(item)}
                  className="text-muted hover:text-badge-discount ease-editorial focus-visible:outline-focus -mt-1.5 -mr-2 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 md:hidden"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>

              <p className="text-secondary mt-1 truncate font-sans text-[12.5px] leading-[1.4] sm:text-[13px]">
                {item.brand} · {item.concentration}
              </p>

              <p className="text-secondary mt-0.5 font-sans text-[12.5px] leading-[1.4] tabular-nums sm:text-[13px]">
                Size: {item.sizeMl} ml
                {item.formatLabel ? ` · ${item.formatLabel}` : ''}
                {isAtMaxStock ? (
                  <span className="text-badge-discount ml-2 font-medium">
                    Max stock ({item.maxStock})
                  </span>
                ) : null}
              </p>

              {/* Mobile unit price line */}
              <p className="text-secondary mt-1 font-sans text-[12px] tabular-nums md:hidden">
                Unit: ৳ {item.priceBdt.toLocaleString('en-US')}
              </p>
            </div>

            {/* Desktop inline remove trigger */}
            <div className="mt-2.5 hidden md:block">
              <button
                type="button"
                data-cart-row-remove="true"
                onClick={() => onRemove(item)}
                className="text-secondary hover:text-badge-discount ease-editorial focus-visible:outline-focus inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] py-1 font-sans text-[12.5px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            </div>

            {/* Mobile bottom bar: quantity stepper + line total */}
            <div className="mt-3 flex items-center justify-between gap-3 md:hidden">
              <div
                role="group"
                aria-label={`Quantity for ${item.name} (${item.sizeMl} ml)`}
                className="border-input-border bg-surface-elevated inline-flex h-[40px] items-center rounded-[4px] border"
              >
                <button
                  type="button"
                  disabled={isAtMinQty}
                  aria-label={`Decrease quantity of ${item.name}`}
                  onClick={() => onDecrement(item.id)}
                  className="text-brand hover:bg-surface-subtle focus-visible:outline-focus inline-flex h-full w-10 cursor-pointer items-center justify-center rounded-l-[3px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Minus aria-hidden="true" className="h-3.5 w-3.5" />
                </button>

                <span className="text-brand min-w-[34px] px-1.5 text-center font-sans text-[13px] leading-none font-medium tabular-nums">
                  {item.quantity}
                </span>

                <button
                  type="button"
                  disabled={isAtMaxStock}
                  aria-label={`Increase quantity of ${item.name}`}
                  onClick={() => onIncrement(item.id)}
                  className="text-brand hover:bg-surface-subtle focus-visible:outline-focus inline-flex h-full w-10 cursor-pointer items-center justify-center rounded-r-[3px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-col items-end leading-none tabular-nums">
                <span className="text-brand font-sans text-[15px] font-semibold">
                  ৳ {lineTotalBdt.toLocaleString('en-US')}
                </span>
                {lineCompareAtBdt ? (
                  <span className="text-secondary mt-1 font-sans text-[11.5px] line-through">
                    ৳ {lineCompareAtBdt.toLocaleString('en-US')}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Column 2 (Desktop): Unit Price */}
        <div className="hidden flex-col items-end text-right tabular-nums md:flex">
          <span className="text-primary font-sans text-[14px] font-medium">
            ৳ {item.priceBdt.toLocaleString('en-US')}
          </span>
          {hasUnitDiscount && item.compareAtPriceBdt ? (
            <span className="text-secondary mt-1 font-sans text-[12px] line-through">
              ৳ {item.compareAtPriceBdt.toLocaleString('en-US')}
            </span>
          ) : null}
        </div>

        {/* Column 3 (Desktop): Quantity Stepper */}
        <div className="hidden justify-center md:flex">
          <div
            role="group"
            aria-label={`Quantity for ${item.name} (${item.sizeMl} ml)`}
            className="border-input-border bg-surface-elevated inline-flex h-[38px] items-center rounded-[4px] border"
          >
            <button
              type="button"
              data-cart-ledger-qty-dec="true"
              disabled={isAtMinQty}
              aria-label={`Decrease quantity of ${item.name}`}
              onClick={() => onDecrement(item.id)}
              className="text-brand hover:bg-surface-subtle ease-editorial focus-visible:outline-focus inline-flex h-full w-9 cursor-pointer items-center justify-center rounded-l-[3px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Minus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>

            <span
              data-cart-ledger-qty-val="true"
              className="text-brand min-w-[34px] px-1.5 text-center font-sans text-[13.5px] leading-none font-medium tabular-nums"
            >
              {item.quantity}
            </span>

            <button
              type="button"
              data-cart-ledger-qty-inc="true"
              disabled={isAtMaxStock}
              aria-label={`Increase quantity of ${item.name}`}
              onClick={() => onIncrement(item.id)}
              className="text-brand hover:bg-surface-subtle ease-editorial focus-visible:outline-focus inline-flex h-full w-9 cursor-pointer items-center justify-center rounded-r-[3px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Column 4 (Desktop): Line Total */}
        <div className="hidden flex-col items-end text-right tabular-nums md:flex">
          <span
            data-cart-ledger-line-total="true"
            className="text-brand font-sans text-[15.5px] font-semibold"
          >
            ৳ {lineTotalBdt.toLocaleString('en-US')}
          </span>
          {lineSavingsBdt > 0 ? (
            <span className="text-badge-discount mt-1 font-sans text-[12px] font-medium">
              Save ৳ {lineSavingsBdt.toLocaleString('en-US')}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
