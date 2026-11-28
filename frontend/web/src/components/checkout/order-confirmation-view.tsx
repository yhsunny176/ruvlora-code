import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Copy } from 'lucide-react';
import { OrderTrackingPanel } from '@/components/checkout/order-tracking-panel';
import type { CheckoutOrderReceipt } from '@/lib/checkout-client';

const UTC_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const SUPPORT_PHONE = {
  display: '+8801751832763',
  href: 'tel:+8801751832763',
} as const;

/**
 * Formats an ISO timestamp deterministically as `DD Mon, YYYY` in UTC
 * to prevent server/client locale mismatches during hydration.
 */
export function formatOrderDate(isoDate?: string): string {
  const parsed = isoDate ? new Date(isoDate) : new Date();
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const day = String(safeDate.getUTCDate()).padStart(2, '0');
  const month = UTC_MONTHS[safeDate.getUTCMonth()] ?? 'Jan';
  const year = safeDate.getUTCFullYear();
  return `${day} ${month}, ${year}`;
}

export interface OrderConfirmationViewProps {
  readonly orderNumber: string;
  readonly receipt: CheckoutOrderReceipt | null;
  readonly copied: boolean;
  readonly onCopyOrderNumber: () => void;
  readonly onDownloadInvoice: () => void;
}

/**
 * Pure two-column order confirmation layout matching `ruvlora-design/order confirmation page.jpg`
 * with Ruvlora fragrance line-items, BDT COD totals, and Track Orders panel.
 */
export function OrderConfirmationView({
  orderNumber,
  receipt,
  copied,
  onCopyOrderNumber,
  onDownloadInvoice,
}: OrderConfirmationViewProps): React.JSX.Element {
  const cleanOrderNumber = orderNumber.replace(/^#+/, '');
  const formattedDate = formatOrderDate(receipt?.createdAt);
  const customerGreetingName = receipt?.customerName?.trim() || 'Valued Customer';
  const totalItemsLabel = receipt ? String(receipt.breakdown.itemCount).padStart(2, '0') : '—';

  return (
    <section
      aria-labelledby="order-confirmed-heading"
      className="mx-auto w-full max-w-[1440px] px-3 py-8 sm:px-6 sm:py-10 md:px-8 lg:px-12 lg:py-12 xl:px-20"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.32fr)_minmax(0,0.88fr)] lg:items-stretch lg:gap-10 xl:gap-12">
        {/* Left Column: Order Summary & Receipt Breakdown */}
        <div data-order-confirm-reveal className="flex flex-col">
          <header>
            <h1
              id="order-confirmed-heading"
              className="text-brand font-sans text-[26px] leading-[1.15] font-bold tracking-[-0.02em] sm:text-[32px]"
            >
              Your Order Confirmed
            </h1>
            <p className="text-brand mt-5 font-sans text-[18px] leading-[1.3] font-semibold sm:text-[20px]">
              Hi, {customerGreetingName}
            </p>
            <p className="text-secondary mt-1.5 font-sans text-[14px] leading-[1.55]">
              Your order has been confirmed and will be shipping soon.
            </p>
          </header>

          <hr className="border-hairline my-6 border-t" />

          {/* 4-Column Order Metadata Row */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
            <div>
              <dt className="text-secondary font-sans text-[13px] leading-[1.4]">Order Date</dt>
              <dd className="text-brand mt-1 font-sans text-[14px] font-medium tabular-nums">
                {formattedDate}
              </dd>
            </div>

            <div>
              <dt className="text-secondary font-sans text-[13px] leading-[1.4]">Order Number</dt>
              <dd className="mt-1 flex items-center gap-1.5">
                <span className="text-brand font-sans text-[14px] font-medium break-all tabular-nums">
                  #{cleanOrderNumber}
                </span>
                <button
                  type="button"
                  onClick={onCopyOrderNumber}
                  aria-label={copied ? 'Order number copied' : 'Copy order number'}
                  className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none print:hidden"
                >
                  {copied ? (
                    <Check aria-hidden="true" className="text-status-confirmed h-3.5 w-3.5" />
                  ) : (
                    <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                </button>
                <span className="sr-only" aria-live="polite">
                  {copied ? 'Order number copied to clipboard' : ''}
                </span>
              </dd>
            </div>

            <div>
              <dt className="text-secondary font-sans text-[13px] leading-[1.4]">Payment Method</dt>
              <dd className="text-brand mt-1 font-sans text-[14px] font-medium">
                Cash On Delivery
              </dd>
            </div>

            <div>
              <dt className="text-secondary font-sans text-[13px] leading-[1.4]">Total Items</dt>
              <dd className="text-brand mt-1 font-sans text-[14px] font-medium tabular-nums">
                {totalItemsLabel}
              </dd>
            </div>
          </dl>

          {/* Itemized Fragrance Cards or Guest Session Fallback */}
          {receipt && receipt.items.length > 0 ? (
            <>
              <ul role="list" className="mt-6 space-y-4">
                {receipt.items.map((item) => (
                  <li
                    key={item.id}
                    className="bg-surface-subtle flex items-start gap-3.5 rounded-[6px] p-4 sm:gap-5 sm:p-5"
                  >
                    <div className="bg-hairline/70 h-[72px] w-[96px] shrink-0 overflow-hidden rounded-[4px] sm:h-[88px] sm:w-[128px]">
                      <img
                        src={item.imageSrc}
                        alt={item.name}
                        width={128}
                        height={88}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-brand font-sans text-[15.5px] leading-[1.3] font-bold sm:text-[18px]">
                        {item.name}
                      </p>
                      <p className="text-secondary mt-1.5 font-sans text-[13px] leading-[1.4] sm:text-[14px]">
                        Variant: {item.concentration}
                      </p>
                      <p className="text-secondary mt-1 font-sans text-[13px] leading-[1.4] tabular-nums sm:text-[14px]">
                        Size: {item.sizeMl} ml
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-secondary font-sans text-[13px] leading-[1.4] tabular-nums">
                        Qty {item.quantity}
                      </p>
                      <p className="text-brand mt-1.5 font-sans text-[15.5px] font-bold whitespace-nowrap tabular-nums sm:text-[18px]">
                        Tk. {item.lineTotalBdt.toLocaleString('en-US')}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <hr className="border-hairline my-6 border-t" />

              {/* Financial Breakdown & Delivery Address */}
              <dl className="space-y-3 font-sans text-[14px] leading-[1.5] sm:text-[14.5px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-secondary">Coupon Discount:</dt>
                  <dd className="text-primary tabular-nums">
                    {receipt.breakdown.discount > 0
                      ? `-Tk. ${receipt.breakdown.discount.toLocaleString('en-US')}`
                      : '0'}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-secondary">Delivery Charge:</dt>
                  <dd className="text-primary tabular-nums">
                    Tk. {receipt.breakdown.deliveryCharge.toLocaleString('en-US')}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <dt className="text-secondary">Subtotal</dt>
                  <dd className="text-primary tabular-nums">
                    Tk. {receipt.breakdown.subtotal.toLocaleString('en-US')}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-6 pt-1">
                  <dt className="text-secondary shrink-0">Delivery Address</dt>
                  <dd className="text-primary text-right leading-[1.5]">
                    <span className="block">{receipt.deliveryAddress}</span>
                    <span className="block">
                      {receipt.deliveryCity}, {receipt.deliveryDistrict}
                    </span>
                  </dd>
                </div>
              </dl>

              <hr className="border-hairline my-6 border-t" />

              {/* Grand Total */}
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-brand font-sans text-[20px] leading-[1.2] font-semibold sm:text-[22px]">
                  Grand Total :
                </span>
                <span className="text-brand font-sans text-[20px] leading-[1.2] font-semibold whitespace-nowrap tabular-nums sm:text-[22px]">
                  BDT {receipt.breakdown.total.toLocaleString('en-US')}
                </span>
              </div>
            </>
          ) : (
            <div className="bg-surface-subtle border-hairline mt-6 rounded-[6px] border p-5 sm:p-6">
              <p className="text-brand font-sans text-[15px] font-semibold">
                Cash on Delivery Verification Scheduled
              </p>
              <p className="text-secondary mt-1.5 font-sans text-[13.5px] leading-[1.6]">
                Your order #{cleanOrderNumber} is recorded in our system. For guest privacy,
                itemized bottle receipts are only retained in the active checkout browser session.
                Our team will call your mobile number shortly to confirm your shipping address
                before dispatch.
              </p>
            </div>
          )}

          {/* Support Banner */}
          <div className="bg-surface-subtle mt-6 flex flex-col gap-2 rounded-[6px] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
            <p className="text-brand font-sans text-[14px] font-medium">Thank You For Ordering!</p>
            <p className="text-secondary font-sans text-[14px]">
              Have any Questions?{' '}
              <a
                href={SUPPORT_PHONE.href}
                className="text-status-confirmed focus-visible:outline-focus inline-flex min-h-[44px] items-center font-medium tabular-nums hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-0"
              >
                Call Us: {SUPPORT_PHONE.display}
              </a>
            </p>
          </div>

          <div className="mt-5 print:hidden">
            <Link
              href="/shop"
              className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] font-sans text-[13.5px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>Continue Shopping</span>
            </Link>
          </div>
        </div>

        {/* Right Column: Track Orders Panel */}
        <OrderTrackingPanel
          orderNumber={cleanOrderNumber}
          formattedDate={formattedDate}
          status={receipt?.status ?? 'confirmed'}
          onDownloadInvoice={onDownloadInvoice}
        />
      </div>
    </section>
  );
}
