'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import type { CustomerAddress } from '@ruvlora/shared';
import { SavedAddresses } from '@/components/account/saved-addresses';
import { CheckoutSelect } from '@/components/checkout/checkout-select';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import { BANGLADESH_DISTRICTS, getUpazilasForDistrict } from '@/lib/bangladesh-locations';
import type { CheckoutFieldErrors, CheckoutFormValues } from '@/lib/checkout-client';

/** Typed fields; district and thana go through their own handlers. */
export type CheckoutTextField =
  'customerName' | 'customerPhone' | 'customerEmail' | 'deliveryAddress' | 'orderNotes';

export interface CheckoutFieldRefs {
  readonly nameInputRef: React.RefObject<HTMLInputElement | null>;
  readonly phoneInputRef: React.RefObject<HTMLInputElement | null>;
  readonly emailInputRef: React.RefObject<HTMLInputElement | null>;
  readonly districtTriggerRef: React.RefObject<HTMLButtonElement | null>;
  readonly thanaTriggerRef: React.RefObject<HTMLButtonElement | null>;
  readonly addressInputRef: React.RefObject<HTMLInputElement | null>;
  readonly notesInputRef: React.RefObject<HTMLTextAreaElement | null>;
}

export interface CheckoutShippingSectionProps {
  readonly values: CheckoutFormValues;
  readonly fieldErrors: CheckoutFieldErrors;
  readonly refs: CheckoutFieldRefs;
  readonly savedAddressId: string | null;
  readonly onFieldChange: (key: CheckoutTextField, value: string) => void;
  readonly onDistrictChange: (district: string) => void;
  readonly onThanaChange: (thana: string) => void;
  readonly onSelectSavedAddress: (address: CustomerAddress) => void;
  readonly onSavedAddressesLoaded: (addresses: CustomerAddress[]) => void;
}

export function CheckoutShippingSection({
  values,
  fieldErrors,
  refs,
  savedAddressId,
  onFieldChange,
  onDistrictChange,
  onThanaChange,
  onSelectSavedAddress,
  onSavedAddressesLoaded,
}: CheckoutShippingSectionProps): React.JSX.Element {
  const { user } = useStorefrontAuth();
  const {
    customerName,
    customerPhone,
    customerEmail,
    deliveryDistrict,
    deliveryThana,
    deliveryAddress,
    orderNotes,
  } = values;
  // Notes kept from before the form remounted (bag emptied, then undone) stay visible.
  const [showOrderNotes, setShowOrderNotes] = React.useState(orderNotes !== '');
  const upazilaOptions = React.useMemo(
    () => getUpazilasForDistrict(deliveryDistrict),
    [deliveryDistrict],
  );

  return (
    <section
      aria-labelledby="shipping-details-heading"
      className="bg-surface-subtle border-hairline rounded-[6px] border p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            id="shipping-details-heading"
            className="text-brand font-sans text-[21px] leading-[1.25] font-semibold tracking-[-0.015em] sm:text-[23px]"
          >
            Shipping Details
          </h1>
          <p className="text-secondary mt-1 font-sans text-[13.5px] leading-[1.45]">
            Fill in your delivery information before confirming your order
          </p>
        </div>
      </div>

      {user ? (
        <div className="border-hairline bg-surface-elevated mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border px-3.5 py-2.5 font-sans text-[13px]">
          <span className="text-brand inline-flex items-center gap-2 font-medium">
            <Check aria-hidden="true" className="text-accent-gold h-4 w-4 shrink-0" />
            Ordering as {user.fullName}
          </span>
          <span className="text-secondary text-[12px]">{user.email}</span>
        </div>
      ) : (
        <div className="border-hairline bg-surface-elevated mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[4px] border px-3.5 py-2.5 font-sans text-[13px]">
          <span className="text-secondary">Checking out as a guest</span>
          <Link
            href="/login?next=/checkout"
            className="text-brand hover:text-accent-gold ease-editorial focus-visible:outline-focus font-medium underline underline-offset-4 transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            Have an account? Sign in
          </Link>
        </div>
      )}

      <div className="mt-5 space-y-4">
        {/* Name* */}
        <div>
          <label
            htmlFor="checkout-name"
            className="text-brand mb-1.5 block font-sans text-[13.5px] font-medium"
          >
            Name<span className="text-badge-discount">*</span>
          </label>
          <input
            ref={refs.nameInputRef}
            id="checkout-name"
            name="customerName"
            type="text"
            required
            autoComplete="name"
            placeholder="Enter your full name"
            value={customerName}
            aria-invalid={Boolean(fieldErrors.customerName)}
            aria-describedby={fieldErrors.customerName ? 'checkout-name-error' : undefined}
            onChange={(e) => onFieldChange('customerName', e.target.value)}
            className={`bg-surface-elevated text-brand placeholder:text-placeholder h-[44px] w-full rounded-[4px] border px-3.5 font-sans text-[14px] transition-colors duration-150 focus:outline-none ${
              fieldErrors.customerName
                ? 'border-badge-discount focus:border-badge-discount'
                : 'border-input-border focus:border-focus'
            }`}
          />
          {fieldErrors.customerName ? (
            <p id="checkout-name-error" className="text-badge-discount mt-1 text-[12px]">
              {fieldErrors.customerName}
            </p>
          ) : null}
        </div>

        {/* Phone Number* */}
        <div>
          <label
            htmlFor="checkout-phone"
            className="text-brand mb-1.5 block font-sans text-[13.5px] font-medium"
          >
            Phone Number<span className="text-badge-discount">*</span>
          </label>
          <div
            className={`bg-surface-elevated flex h-[44px] w-full overflow-hidden rounded-[4px] border transition-colors duration-150 ${
              fieldErrors.customerPhone
                ? 'border-badge-discount focus-within:border-badge-discount'
                : 'border-input-border focus-within:border-focus'
            }`}
          >
            <span className="bg-surface border-input-border text-brand flex shrink-0 items-center border-r px-3.5 font-sans text-[14px] font-medium tabular-nums select-none">
              +88
            </span>
            <input
              ref={refs.phoneInputRef}
              id="checkout-phone"
              name="customerPhone"
              type="tel"
              inputMode="tel"
              required
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              value={customerPhone}
              aria-invalid={Boolean(fieldErrors.customerPhone)}
              aria-describedby="checkout-phone-hint"
              onChange={(e) => onFieldChange('customerPhone', e.target.value)}
              className="text-brand placeholder:text-placeholder h-full min-w-0 flex-1 bg-transparent px-3.5 font-sans text-[14px] tabular-nums focus:outline-none"
            />
          </div>
          {fieldErrors.customerPhone ? (
            <p id="checkout-phone-hint" className="text-badge-discount mt-1 text-[12px]">
              {fieldErrors.customerPhone}
            </p>
          ) : (
            <p id="checkout-phone-hint" className="text-secondary mt-1.5 text-[12px]">
              We will call this number to verify your COD order before dispatch.
            </p>
          )}
        </div>

        {/* Email (Optional) */}
        <div>
          <label
            htmlFor="checkout-email"
            className="text-brand mb-1.5 block font-sans text-[13.5px] font-medium"
          >
            Email <span className="text-secondary font-normal">(Optional)</span>
          </label>
          <input
            ref={refs.emailInputRef}
            id="checkout-email"
            name="customerEmail"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={customerEmail}
            aria-invalid={Boolean(fieldErrors.customerEmail)}
            aria-describedby={fieldErrors.customerEmail ? 'checkout-email-error' : undefined}
            onChange={(e) => onFieldChange('customerEmail', e.target.value)}
            className={`bg-surface-elevated text-brand placeholder:text-placeholder h-[44px] w-full rounded-[4px] border px-3.5 font-sans text-[14px] transition-colors duration-150 focus:outline-none ${
              fieldErrors.customerEmail
                ? 'border-badge-discount focus:border-badge-discount'
                : 'border-input-border focus:border-focus'
            }`}
          />
          {fieldErrors.customerEmail ? (
            <p id="checkout-email-error" className="text-badge-discount mt-1 text-[12px]">
              {fieldErrors.customerEmail}
            </p>
          ) : null}
        </div>

        {/* Address: District + Thana / Upazila + Street */}
        <div>
          <span className="text-brand mb-1.5 block font-sans text-[13.5px] font-medium">
            Address<span className="text-badge-discount">*</span>
          </span>

          {user ? (
            <div className="mb-3">
              <SavedAddresses
                selectedId={savedAddressId}
                onSelect={onSelectSavedAddress}
                onLoaded={onSavedAddressesLoaded}
              />
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <CheckoutSelect
                id="checkout-district"
                label="District"
                value={deliveryDistrict}
                options={BANGLADESH_DISTRICTS}
                placeholder="Select District"
                searchPlaceholder="Search district..."
                error={fieldErrors.deliveryDistrict}
                onChange={onDistrictChange}
                triggerRef={refs.districtTriggerRef}
              />
              {fieldErrors.deliveryDistrict ? (
                <p className="text-badge-discount mt-1 text-[12px]">
                  {fieldErrors.deliveryDistrict}
                </p>
              ) : null}
            </div>

            <div>
              <CheckoutSelect
                id="checkout-thana"
                label="Thana / Upazila"
                value={deliveryThana}
                options={upazilaOptions}
                placeholder={
                  deliveryDistrict ? 'Select Thana / Upazila' : 'Select a district first'
                }
                disabled={!deliveryDistrict}
                searchPlaceholder={`Search in ${deliveryDistrict}...`}
                error={fieldErrors.deliveryCity}
                onChange={onThanaChange}
                triggerRef={refs.thanaTriggerRef}
              />
              {fieldErrors.deliveryCity ? (
                <p className="text-badge-discount mt-1 text-[12px]">{fieldErrors.deliveryCity}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-3">
            <label htmlFor="checkout-address" className="sr-only">
              Street Address
            </label>
            <input
              ref={refs.addressInputRef}
              id="checkout-address"
              name="deliveryAddress"
              type="text"
              required
              autoComplete="street-address"
              placeholder="Road Name, House Name / Number, Flat / Sector"
              value={deliveryAddress}
              aria-invalid={Boolean(fieldErrors.deliveryAddress)}
              aria-describedby={fieldErrors.deliveryAddress ? 'checkout-address-error' : undefined}
              onChange={(e) => onFieldChange('deliveryAddress', e.target.value)}
              className={`bg-surface-elevated text-brand placeholder:text-placeholder h-[44px] w-full rounded-[4px] border px-3.5 font-sans text-[14px] transition-colors duration-150 focus:outline-none ${
                fieldErrors.deliveryAddress
                  ? 'border-badge-discount focus:border-badge-discount'
                  : 'border-input-border focus:border-focus'
              }`}
            />
            {fieldErrors.deliveryAddress ? (
              <p id="checkout-address-error" className="text-badge-discount mt-1 text-[12px]">
                {fieldErrors.deliveryAddress}
              </p>
            ) : null}
          </div>
        </div>

        {/* Optional Delivery Note */}
        <div className="pt-0.5">
          {!showOrderNotes ? (
            <button
              type="button"
              onClick={() => setShowOrderNotes(true)}
              className="text-secondary hover:text-brand ease-editorial focus-visible:outline-focus inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] py-1 font-sans text-[13px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              + Add delivery instructions (optional)
            </button>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="checkout-notes"
                  className="text-brand font-sans text-[13.5px] font-medium"
                >
                  Delivery Instructions{' '}
                  <span className="text-secondary font-normal">(Optional)</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowOrderNotes(false);
                    onFieldChange('orderNotes', '');
                  }}
                  className="text-secondary hover:text-brand inline-flex cursor-pointer items-center gap-1 font-sans text-[12px]"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
              <textarea
                ref={refs.notesInputRef}
                id="checkout-notes"
                name="orderNotes"
                rows={2}
                maxLength={500}
                placeholder="Landmark, preferred call window, or gate instructions"
                value={orderNotes}
                onChange={(e) => onFieldChange('orderNotes', e.target.value)}
                className="border-input-border bg-surface-elevated text-brand placeholder:text-placeholder focus:border-focus w-full rounded-[4px] border px-3.5 py-2.5 font-sans text-[13.5px] leading-[1.45] transition-colors duration-150 focus:outline-none"
              />
              <div className="mt-1 flex items-center justify-between">
                {fieldErrors.orderNotes ? (
                  <p className="text-badge-discount text-[12px]">{fieldErrors.orderNotes}</p>
                ) : (
                  <span />
                )}
                <span className="text-secondary font-sans text-[11.5px] tabular-nums">
                  {orderNotes.length}/500
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
