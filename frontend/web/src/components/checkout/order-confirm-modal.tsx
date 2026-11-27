'use client';

import * as React from 'react';
import { MapPin, ShieldCheck, X } from 'lucide-react';
import type { CartItem } from '@/stores/cart-store';

export interface OrderConfirmModalProps {
  readonly isOpen: boolean;
  readonly isSubmitting: boolean;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly deliveryAddress: string;
  readonly deliveryCity: string;
  readonly deliveryDistrict: string;
  readonly deliveryZoneName: string;
  readonly estimatedDeliveryDays: string;
  readonly items: readonly CartItem[];
  readonly itemCount: number;
  readonly subtotalBdt: number;
  readonly discountBdt: number;
  readonly deliveryChargeBdt: number;
  readonly grandTotalBdt: number;
  readonly appliedCoupon?: string | null | undefined;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible review-and-confirm modal shown on `/checkout` after form validation
 * so the customer explicitly verifies shipping details and COD BDT total before order creation.
 */
export function OrderConfirmModal({
  isOpen,
  isSubmitting,
  customerName,
  customerPhone,
  deliveryAddress,
  deliveryCity,
  deliveryDistrict,
  deliveryZoneName,
  estimatedDeliveryDays,
  items,
  itemCount,
  subtotalBdt,
  discountBdt,
  deliveryChargeBdt,
  grandTotalBdt,
  appliedCoupon,
  onCancel,
  onConfirm,
}: OrderConfirmModalProps): React.JSX.Element | null {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const confirmBtnRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      confirmBtnRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        if (!isSubmitting) {
          event.preventDefault();
          onCancel();
        }
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusables.length === 0) {
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, isSubmitting, onCancel]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="bg-brand/50 fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-[2px] sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-order-modal-title"
        aria-describedby="confirm-order-modal-desc"
        className="border-hairline bg-surface-elevated flex max-h-[90vh] w-full max-w-[520px] flex-col overflow-hidden rounded-[8px] border shadow-xl"
      >
        {/* Header */}
        <div className="border-hairline flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div>
            <h2
              id="confirm-order-modal-title"
              className="text-brand font-sans text-[19px] leading-[1.25] font-bold sm:text-[21px]"
            >
              Confirm Your Order
            </h2>
            <p
              id="confirm-order-modal-desc"
              className="text-secondary mt-1 font-sans text-[13px] leading-[1.45]"
            >
              Please review your delivery details and Cash on Delivery total before placing your
              order.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus -mt-1 -mr-2 inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div data-lenis-prevent className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
          {/* Delivery Summary */}
          <div className="bg-surface-subtle border-hairline space-y-2.5 rounded-[6px] border p-4 font-sans text-[13.5px]">
            <div className="text-brand flex items-center gap-2 font-semibold">
              <MapPin aria-hidden="true" className="text-accent-gold h-4 w-4 shrink-0" />
              <span>Delivery &amp; Contact</span>
            </div>
            <dl className="space-y-1.5">
              <div className="flex justify-between gap-4">
                <dt className="text-secondary shrink-0">Recipient</dt>
                <dd className="text-brand text-right font-medium">{customerName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-secondary shrink-0">Mobile</dt>
                <dd className="text-brand text-right font-medium tabular-nums">{customerPhone}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-secondary shrink-0">Address</dt>
                <dd className="text-primary text-right leading-[1.45]">
                  {deliveryAddress}, {deliveryCity}, {deliveryDistrict}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-secondary shrink-0">Delivery Area</dt>
                <dd className="text-brand text-right">
                  {deliveryZoneName} · {estimatedDeliveryDays}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-secondary shrink-0">Payment Method</dt>
                <dd className="text-brand text-right font-medium">Cash on Delivery</dd>
              </div>
            </dl>
          </div>

          {/* Items Summary */}
          <div>
            <p className="text-brand font-sans text-[13.5px] font-semibold">
              Order Items ({itemCount} {itemCount === 1 ? 'item' : 'items'})
            </p>
            <ul role="list" className="divide-hairline mt-2 divide-y">
              {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-brand truncate font-sans text-[13.5px] font-medium">
                      {item.name}
                    </p>
                    <p className="text-secondary font-sans text-[12px] tabular-nums">
                      {item.sizeMl} ml · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="text-brand shrink-0 font-sans text-[13.5px] font-semibold whitespace-nowrap tabular-nums">
                    Tk. {(item.priceBdt * item.quantity).toLocaleString('en-US')}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Totals */}
          <dl className="border-hairline space-y-2 border-t pt-3 font-sans text-[13.5px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-secondary">Subtotal</dt>
              <dd className="text-primary tabular-nums">
                Tk. {subtotalBdt.toLocaleString('en-US')}
              </dd>
            </div>
            {discountBdt > 0 ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-secondary">Coupon Discount</dt>
                <dd className="text-primary tabular-nums">
                  -Tk. {discountBdt.toLocaleString('en-US')}
                </dd>
              </div>
            ) : appliedCoupon ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-secondary">Coupon Code</dt>
                <dd className="text-brand font-medium">{appliedCoupon}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-secondary">Delivery Charge</dt>
              <dd className="text-primary tabular-nums">
                Tk. {deliveryChargeBdt.toLocaleString('en-US')}
              </dd>
            </div>
            <div className="border-hairline flex items-baseline justify-between gap-3 border-t pt-2.5">
              <dt className="text-brand text-[15px] font-semibold">Total Payable (COD)</dt>
              <dd className="text-brand text-[17px] font-bold whitespace-nowrap tabular-nums">
                BDT {grandTotalBdt.toLocaleString('en-US')}
              </dd>
            </div>
          </dl>

          <p className="text-secondary flex items-center gap-2 font-sans text-[12px] leading-[1.45]">
            <ShieldCheck aria-hidden="true" className="text-accent-gold h-4 w-4 shrink-0" />
            <span>Our team will call your mobile number to confirm before COD dispatch.</span>
          </p>
        </div>

        {/* Footer Actions */}
        <div className="border-hairline flex flex-col-reverse gap-2.5 border-t px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="border-input-border bg-surface-elevated text-brand hover:border-brand ease-editorial focus-visible:outline-focus inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-[4px] border px-5 font-sans text-[13.5px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none"
          >
            Review Details
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="bg-brand hover:bg-accent-gold text-on-dark ease-editorial focus-visible:outline-focus inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-[4px] px-6 font-sans text-[13.5px] font-semibold tracking-[0.04em] transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-65 motion-reduce:transition-none"
          >
            {isSubmitting ? 'Placing Order...' : 'Confirm & Place Order'}
          </button>
        </div>
      </div>
    </div>
  );
}
