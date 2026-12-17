import type * as React from 'react';
import { Truck } from 'lucide-react';
import type { CheckoutDeliveryZone } from '@/lib/checkout-client';

export interface CheckoutDeliveryPaymentProps {
  readonly zones: readonly CheckoutDeliveryZone[];
  readonly selectedZone: CheckoutDeliveryZone | null;
  readonly deliveryDistrict: string;
  readonly deliveryThana: string;
}

/** Delivery area (set from the address, never picked by hand) and the COD-only payment method. */
export function CheckoutDeliveryPayment({
  zones,
  selectedZone,
  deliveryDistrict,
  deliveryThana,
}: CheckoutDeliveryPaymentProps): React.JSX.Element {
  return (
    <>
      {/* Delivery Area */}
      <section aria-labelledby="delivery-area-heading" className="@container mt-8">
        <h2
          id="delivery-area-heading"
          className="text-brand mb-3.5 font-sans text-[18px] font-semibold sm:text-[20px]"
        >
          Delivery Area
        </h2>
        <p
          id="delivery-area-hint"
          aria-live="polite"
          data-checkout-zone-hint="true"
          className="text-secondary -mt-2 mb-3.5 font-sans text-[12.5px]"
        >
          {selectedZone
            ? `Set to ${selectedZone.name} from your address (${deliveryThana.trim() ? `${deliveryThana.trim()}, ` : ''}${deliveryDistrict}).`
            : 'Choose your district and area above and the delivery area is selected automatically.'}
        </p>

        <div
          role="radiogroup"
          aria-labelledby="delivery-area-heading"
          aria-describedby="delivery-area-hint"
          aria-disabled="true"
          className="grid grid-cols-1 gap-3.5 @3xl:grid-cols-3"
        >
          {zones.map((zone) => {
            const isSelected = selectedZone?.slug === zone.slug;
            return (
              <div
                key={zone.id}
                role="radio"
                aria-checked={isSelected}
                aria-disabled={!isSelected}
                data-checkout-zone={zone.slug}
                className={`bg-surface-elevated ease-editorial flex w-full items-stretch rounded-[6px] border p-2 text-left transition-[border-color,opacity] duration-[250ms] motion-reduce:transition-none ${
                  isSelected
                    ? 'border-accent-gold ring-accent-gold ring-1'
                    : 'border-input-border opacity-50'
                }`}
              >
                <div className="bg-surface-subtle flex w-full items-center justify-between gap-3 rounded-[4px] px-3.5 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="bg-surface-elevated border-hairline flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border">
                      <Truck
                        aria-hidden="true"
                        className={`h-[18px] w-[18px] ${
                          isSelected ? 'text-accent-gold' : 'text-brand'
                        }`}
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="text-brand font-sans text-[14px] leading-[1.25] font-medium">
                        {zone.name}
                      </p>
                      <p className="text-secondary mt-0.5 font-sans text-[12.5px] leading-[1.3] tabular-nums">
                        ৳ {zone.charge.toLocaleString('en-US')} · {zone.estimatedDeliveryDays}
                      </p>
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150 ${
                      isSelected ? 'border-accent-gold' : 'border-input-border'
                    }`}
                  >
                    {isSelected ? (
                      <span className="bg-accent-gold h-2.5 w-2.5 rounded-full" />
                    ) : null}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Payment Method */}
      <section aria-labelledby="payment-method-heading" className="mt-8">
        <h2
          id="payment-method-heading"
          className="text-brand mb-3.5 font-sans text-[18px] font-semibold sm:text-[20px]"
        >
          Payment Method
        </h2>

        <div
          role="radiogroup"
          aria-labelledby="payment-method-heading"
          className="border-accent-gold bg-surface-elevated ring-accent-gold flex w-full items-center justify-between gap-4 rounded-[6px] border px-4 py-4 ring-1"
        >
          <div>
            <p className="text-brand font-sans text-[15px] leading-[1.3] font-semibold">
              Cash on Delivery
            </p>
            <p className="text-secondary mt-0.5 font-sans text-[12.5px] leading-[1.4]">
              Pay in cash upon delivery · Verified by phone before dispatch
            </p>
          </div>
          <span
            aria-hidden="true"
            className="border-accent-gold flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
          >
            <span className="bg-accent-gold h-2.5 w-2.5 rounded-full" />
          </span>
        </div>
      </section>
    </>
  );
}
