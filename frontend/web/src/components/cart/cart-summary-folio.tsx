'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, PhoneCall, ShieldCheck, Truck } from 'lucide-react';
import type { CheckoutDeliveryZone, DeliveryZoneSlug } from '@/lib/checkout-client';
import { cn, formatCartItemsLabel } from '@/lib/utils';

export interface CartSummaryFolioProps {
  itemCount: number;
  subtotalBdt: number;
  savingsBdt: number;
  zones: readonly CheckoutDeliveryZone[];
  selectedZoneSlug: DeliveryZoneSlug;
  onSelectZone: (slug: DeliveryZoneSlug) => void;
}

/**
 * Sticky warm-stone (`#F7F6F2`) Order Summary folio for `/cart`.
 * Houses the interactive Inside Dhaka / Outside Dhaka COD delivery estimator,
 * itemized BDT breakdown, checkout CTA, and authenticity/verification assurances.
 */
export function CartSummaryFolio({
  itemCount,
  subtotalBdt,
  savingsBdt,
  zones,
  selectedZoneSlug,
  onSelectZone,
}: CartSummaryFolioProps): React.JSX.Element {
  const activeZone = zones.find((zone) => zone.slug === selectedZoneSlug) ?? zones[0]!;
  const estimatedTotalBdt = subtotalBdt + activeZone.charge;

  return (
    <aside
      aria-labelledby="cart-summary-heading"
      data-cart-summary-folio="true"
      className="bg-surface-subtle border-hairline rounded-[4px] border p-5 sm:p-6 lg:sticky lg:top-6"
    >
      <h2
        id="cart-summary-heading"
        className="text-brand font-sans text-[17px] leading-tight font-semibold"
      >
        Order Summary
      </h2>

      {/* Delivery Zone Estimator */}
      <fieldset className="mt-5">
        <div className="flex items-baseline justify-between gap-2">
          <legend className="text-brand font-sans text-[13px] font-medium">
            Delivery Estimate
          </legend>
          <span className="text-secondary font-sans text-[12px]">Select area</span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {zones.map((zone) => {
            const isSelected = zone.slug === activeZone.slug;
            return (
              <label
                key={zone.slug}
                data-cart-zone-option={zone.slug}
                className={cn(
                  'ease-editorial has-[:focus-visible]:outline-focus flex min-h-[68px] cursor-pointer flex-col items-start justify-between rounded-[4px] border px-3 py-2.5 text-left transition-colors duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 motion-reduce:transition-none',
                  isSelected
                    ? 'border-accent-gold bg-surface-elevated text-brand'
                    : 'border-hairline bg-surface/75 text-secondary hover:border-input-border hover:text-brand',
                )}
              >
                <input
                  type="radio"
                  name="cart-delivery-zone"
                  value={zone.slug}
                  checked={isSelected}
                  onChange={() => onSelectZone(zone.slug)}
                  className="sr-only"
                />

                <div className="flex w-full items-center justify-between gap-1.5">
                  <span className="text-brand font-sans text-[13px] leading-tight font-semibold">
                    {zone.name}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                      isSelected ? 'border-accent-gold' : 'border-input-border',
                    )}
                  >
                    {isSelected ? <span className="bg-accent-gold h-2 w-2 rounded-full" /> : null}
                  </span>
                </div>

                <span className="text-secondary mt-1.5 font-sans text-[12px] leading-none tabular-nums">
                  ৳ {zone.charge.toLocaleString('en-US')} · {zone.estimatedDeliveryDays}
                </span>
              </label>
            );
          })}
        </div>

        <p className="text-secondary mt-2 font-sans text-[12px] leading-[1.45]">
          Final delivery charge &amp; promo coupons are applied at checkout.
        </p>
      </fieldset>

      {/* Price Breakdown */}
      <dl className="border-hairline mt-5 space-y-2.5 border-t pt-4 font-sans text-[14px] tabular-nums">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-secondary">Subtotal ({formatCartItemsLabel(itemCount)})</dt>
          <dd data-cart-page-subtotal="true" className="text-brand font-medium">
            ৳ {subtotalBdt.toLocaleString('en-US')}
          </dd>
        </div>

        {savingsBdt > 0 ? (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-secondary">Product Savings</dt>
            <dd className="text-badge-discount font-medium">
              -৳ {savingsBdt.toLocaleString('en-US')}
            </dd>
          </div>
        ) : null}

        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-secondary">Est. Delivery ({activeZone.name})</dt>
          <dd data-cart-page-delivery="true" className="text-brand font-medium">
            ৳ {activeZone.charge.toLocaleString('en-US')}
          </dd>
        </div>

        <div className="border-hairline mt-3.5 flex items-baseline justify-between gap-3 border-t pt-3.5">
          <div>
            <dt className="text-brand text-[15px] font-semibold">Estimated Total</dt>
            <span className="text-secondary mt-0.5 block text-[12px] font-normal">
              Cash on Delivery (BDT)
            </span>
          </div>
          <dd
            data-cart-page-total="true"
            className="text-brand text-[19px] font-semibold sm:text-[20px]"
          >
            ৳ {estimatedTotalBdt.toLocaleString('en-US')}
          </dd>
        </div>
      </dl>

      {/* Primary & Secondary Actions */}
      <div className="mt-5 space-y-3">
        <Link
          href="/checkout"
          data-cart-page-checkout="true"
          className="bg-accent-gold text-brand hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-[4px] px-5 font-sans text-[13.5px] font-semibold tracking-[0.05em] uppercase transition-colors duration-[250ms] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
          <span>Proceed to Checkout</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </Link>

        <div className="text-center">
          <Link
            href="/shop"
            className="text-brand hover:text-accent-gold focus-visible:outline-focus inline-flex min-h-[36px] items-center justify-center rounded-[2px] px-2 font-sans text-[13.5px] font-medium underline underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Continue Shopping
          </Link>
        </div>
      </div>

      {/* COD & Authenticity Trust Commitments */}
      <ul className="border-hairline mt-5 space-y-2.5 border-t pt-4">
        <li className="text-secondary flex items-start gap-2.5 font-sans text-[12.5px] leading-[1.45]">
          <ShieldCheck aria-hidden="true" className="text-accent-gold mt-0.5 h-4 w-4 shrink-0" />
          <span>100% authentic sealed bottles sourced from trusted suppliers</span>
        </li>
        <li className="text-secondary flex items-start gap-2.5 font-sans text-[12.5px] leading-[1.45]">
          <Truck aria-hidden="true" className="text-accent-gold mt-0.5 h-4 w-4 shrink-0" />
          <span>Cash on Delivery across all 64 districts of Bangladesh</span>
        </li>
        <li className="text-secondary flex items-start gap-2.5 font-sans text-[12.5px] leading-[1.45]">
          <PhoneCall aria-hidden="true" className="text-accent-gold mt-0.5 h-4 w-4 shrink-0" />
          <span>Quick phone verification call before courier dispatch</span>
        </li>
      </ul>
    </aside>
  );
}
