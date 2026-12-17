'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  Lock,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Undo2,
} from 'lucide-react';
import { TurnstileField } from '@/components/auth/turnstile-field';
import { CheckoutItemCard } from '@/components/checkout/checkout-item-card';
import type { CheckoutDeliveryZone } from '@/lib/checkout-client';
import type { CheckoutCoupon } from '@/lib/use-checkout-coupon';
import { useCartStore, type CartItem } from '@/stores/cart-store';

export interface CheckoutTotals {
  readonly itemCount: number;
  readonly subtotalBdt: number;
  readonly discountBdt: number;
  readonly deliveryCharge: number;
  readonly grandTotal: number;
}

export interface CheckoutMobileSummaryProps {
  readonly items: readonly CartItem[];
  readonly totals: CheckoutTotals;
  readonly selectedZone: CheckoutDeliveryZone | null;
}

/** Collapsible order summary bar above the form on small screens. */
export function CheckoutMobileSummary({
  items,
  totals: { itemCount, subtotalBdt, deliveryCharge, grandTotal },
  selectedZone,
}: CheckoutMobileSummaryProps): React.JSX.Element {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="border-hairline bg-surface-subtle mb-6 overflow-hidden rounded-[6px] border lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-order-summary-panel"
        onClick={() => setOpen((prev) => !prev)}
        className="focus-visible:outline-focus flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
      >
        <span className="text-brand inline-flex items-center gap-2 font-sans text-[14px] font-medium">
          <ShoppingBag aria-hidden="true" className="text-accent-gold h-4 w-4 shrink-0" />
          <span>
            Order Summary ({itemCount} {itemCount === 1 ? 'item' : 'items'})
          </span>
          {open ? (
            <ChevronUp aria-hidden="true" className="text-secondary h-4 w-4 shrink-0" />
          ) : (
            <ChevronDown aria-hidden="true" className="text-secondary h-4 w-4 shrink-0" />
          )}
        </span>
        <span className="text-brand font-sans text-[15px] font-semibold tabular-nums">
          BDT {grandTotal.toLocaleString('en-US')}
        </span>
      </button>

      {open ? (
        <div
          id="mobile-order-summary-panel"
          className="border-hairline bg-surface-elevated space-y-3 border-t px-4 py-3.5"
        >
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 font-sans text-[13px]"
              >
                <span className="text-primary min-w-0 truncate">
                  {item.name} ({item.sizeMl} ml) × {item.quantity}
                </span>
                <span className="text-brand shrink-0 font-medium tabular-nums">
                  ৳ {(item.priceBdt * item.quantity).toLocaleString('en-US')}
                </span>
              </li>
            ))}
          </ul>
          <div className="border-hairline space-y-1.5 border-t pt-2.5 font-sans text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-secondary">Subtotal</span>
              <span className="text-brand tabular-nums">
                ৳ {subtotalBdt.toLocaleString('en-US')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-secondary">
                {selectedZone ? `Delivery (${selectedZone.name})` : 'Delivery'}
              </span>
              {selectedZone ? (
                <span className="text-brand tabular-nums">
                  ৳ {deliveryCharge.toLocaleString('en-US')}
                </span>
              ) : (
                <span className="text-secondary">Select a district</span>
              )}
            </div>
            <div className="flex items-center justify-between pt-1 font-semibold">
              <span className="text-brand">Grand Total</span>
              <span className="text-brand tabular-nums">
                BDT {grandTotal.toLocaleString('en-US')}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export interface CheckoutOrderAsideProps {
  readonly items: readonly CartItem[];
  readonly totals: CheckoutTotals;
  readonly selectedZone: CheckoutDeliveryZone | null;
  readonly coupon: CheckoutCoupon;
  readonly isSubmitting: boolean;
  readonly lastRemovedItem: CartItem | null;
  readonly onRemoveItem: (item: CartItem) => void;
  readonly onUndoRemove: () => void;
  readonly onTurnstileToken: (token: string | undefined) => void;
  readonly turnstileResetKey: number;
  readonly turnstileError: string | undefined;
  readonly submitButtonRef: React.RefObject<HTMLButtonElement | null>;
}

/** Right column: items, totals, coupon, Turnstile and the confirm button. */
export function CheckoutOrderAside({
  items,
  totals: { itemCount, subtotalBdt, discountBdt, deliveryCharge, grandTotal },
  selectedZone,
  coupon,
  isSubmitting,
  lastRemovedItem,
  onRemoveItem,
  onUndoRemove,
  onTurnstileToken,
  turnstileResetKey,
  turnstileError,
  submitButtonRef,
}: CheckoutOrderAsideProps): React.JSX.Element {
  const incrementQuantity = useCartStore((state) => state.incrementQuantity);
  const decrementQuantity = useCartStore((state) => state.decrementQuantity);
  const appliedCoupon = coupon.applied;

  return (
    <aside aria-label="Order Confirmation" className="lg:sticky lg:top-6">
      <div className="border-hairline flex items-center justify-between gap-3 border-b pb-3.5">
        <h2 className="text-brand font-sans text-[20px] leading-[1.25] font-semibold sm:text-[22px]">
          Order Confirmation
        </h2>
        <span className="bg-surface-subtle border-hairline text-secondary rounded-[4px] border px-2.5 py-1 font-sans text-[12px] font-medium tabular-nums">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </span>
      </div>

      <div className="mt-4 space-y-3.5">
        {items.map((item) => (
          <CheckoutItemCard
            key={item.id}
            item={item}
            disabled={isSubmitting}
            onIncrement={incrementQuantity}
            onDecrement={decrementQuantity}
            onRemove={onRemoveItem}
          />
        ))}
      </div>

      {lastRemovedItem ? (
        <div className="border-hairline bg-surface-subtle mt-3 flex items-center justify-between gap-3 rounded-[4px] border px-3.5 py-2.5">
          <p className="text-secondary truncate font-sans text-[12.5px]">
            Removed <span className="text-brand font-medium">{lastRemovedItem.name}</span>
          </p>
          <button
            type="button"
            onClick={onUndoRemove}
            className="text-brand hover:text-accent-gold ease-editorial focus-visible:outline-focus inline-flex shrink-0 cursor-pointer items-center gap-1 font-sans text-[12.5px] font-semibold underline underline-offset-4 transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            <Undo2 aria-hidden="true" className="h-3.5 w-3.5" />
            Undo
          </button>
        </div>
      ) : null}

      <Link
        href="/shop"
        data-checkout-add-more="true"
        className="border-input-border bg-surface-elevated text-brand hover:border-brand hover:bg-surface-subtle ease-editorial focus-visible:outline-focus mt-3.5 inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-[4px] border border-dashed font-sans text-[13px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
      >
        <Plus aria-hidden="true" className="text-accent-gold h-4 w-4 shrink-0" />
        Add More Items
      </Link>

      {/* Order Summary */}
      <section aria-labelledby="order-summary-heading" className="mt-7">
        <h3
          id="order-summary-heading"
          className="text-brand border-hairline border-b pb-3 font-sans text-[18px] font-semibold sm:text-[20px]"
        >
          Order Summary
        </h3>

        <dl className="border-hairline space-y-2.5 border-b py-3.5 font-sans text-[14px]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-secondary">Items</dt>
            <dd className="text-brand font-medium tabular-nums">{itemCount}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-secondary">Subtotal</dt>
            <dd className="text-brand font-medium tabular-nums">
              ৳ {subtotalBdt.toLocaleString('en-US')}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-secondary">Coupon Discount</dt>
            <dd className="text-brand font-medium tabular-nums">
              {discountBdt > 0 ? `-৳ ${discountBdt.toLocaleString('en-US')}` : '৳ 0'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-secondary">
              {selectedZone ? `Delivery Charge (${selectedZone.name})` : 'Delivery Charge'}
            </dt>
            {selectedZone ? (
              <dd className="text-brand font-medium tabular-nums">
                ৳ {deliveryCharge.toLocaleString('en-US')}
              </dd>
            ) : (
              <dd data-checkout-delivery-pending="true" className="text-secondary">
                Select a district
              </dd>
            )}
          </div>
        </dl>

        <div className="flex items-baseline justify-between gap-3 py-4">
          <span className="text-brand font-sans text-[18px] font-semibold">Grand Total :</span>
          <span className="text-brand font-sans text-[19px] font-semibold tabular-nums">
            BDT {grandTotal.toLocaleString('en-US')}
          </span>
        </div>
      </section>

      {/* Coupon Code Row */}
      <div className="mt-1">
        <div className="flex gap-2.5">
          <label htmlFor="checkout-coupon" className="sr-only">
            Coupon Code
          </label>
          <input
            id="checkout-coupon"
            type="text"
            value={coupon.input}
            disabled={isSubmitting}
            placeholder="Your Coupon Code here"
            onChange={(e) => coupon.setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                coupon.apply();
              }
            }}
            className="border-input-border bg-surface-elevated text-brand placeholder:text-placeholder focus:border-focus h-[46px] min-w-0 flex-1 rounded-[4px] border px-3.5 font-sans text-[14px] uppercase transition-colors duration-150 placeholder:normal-case focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            disabled={isSubmitting || coupon.isApplying}
            aria-busy={coupon.isApplying || undefined}
            onClick={coupon.apply}
            className="bg-brand hover:bg-accent-gold ease-editorial focus-visible:outline-focus h-[46px] shrink-0 cursor-pointer rounded-[4px] px-6 font-sans text-[13px] font-medium tracking-[0.06em] text-white uppercase transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {coupon.isApplying ? 'CHECKING…' : 'APPLY'}
          </button>
        </div>

        {coupon.error ? (
          <p role="alert" className="text-badge-discount mt-1.5 font-sans text-[12px]">
            {coupon.error}
          </p>
        ) : null}

        {appliedCoupon ? (
          <div className="border-hairline bg-surface-subtle mt-2.5 flex items-center justify-between gap-2 rounded-[4px] border px-3 py-2 font-sans text-[12.5px]">
            <span className="text-brand">
              Code <span className="font-semibold">{appliedCoupon.code}</span> applied: -৳{' '}
              {appliedCoupon.discount.toLocaleString('en-US')} off your subtotal.
            </span>
            <button
              type="button"
              onClick={coupon.remove}
              className="text-secondary hover:text-badge-discount shrink-0 cursor-pointer font-medium underline underline-offset-4"
            >
              Remove
            </button>
          </div>
        ) : null}
      </div>

      {/* Cloudflare Turnstile */}
      <div className="mt-5">
        <TurnstileField
          onTokenChange={onTurnstileToken}
          resetKey={turnstileResetKey}
          error={turnstileError}
        />
      </div>

      {/* Confirm Order CTA */}
      <button
        ref={submitButtonRef}
        type="submit"
        disabled={isSubmitting}
        className="bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus mt-4 inline-flex h-[50px] w-full cursor-pointer items-center justify-center rounded-[4px] px-6 font-sans text-[14px] font-semibold tracking-[0.06em] text-white uppercase transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-65 motion-reduce:transition-none"
      >
        {isSubmitting ? 'CONFIRMING ORDER...' : 'CONFIRM ORDER'}
      </button>

      {/* Trust Micro-Strip */}
      <div className="text-secondary mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 font-sans text-[12px]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5 shrink-0" />
          100% Authentic
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock aria-hidden="true" className="text-accent-gold h-3.5 w-3.5 shrink-0" />
          Phone-Verified COD
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Truck aria-hidden="true" className="text-accent-gold h-3.5 w-3.5 shrink-0" />
          All 64 Districts
        </span>
      </div>
    </aside>
  );
}
