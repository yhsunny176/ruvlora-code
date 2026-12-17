'use client';

import * as React from 'react';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, Undo2 } from 'lucide-react';
import type { CustomerAddress } from '@ruvlora/shared';
import { CheckoutDeliveryPayment } from '@/components/checkout/checkout-delivery-payment';
import {
  CheckoutMobileSummary,
  CheckoutOrderAside,
  type CheckoutTotals,
} from '@/components/checkout/checkout-order-aside';
import {
  CheckoutShippingSection,
  type CheckoutFieldRefs,
  type CheckoutTextField,
} from '@/components/checkout/checkout-shipping-section';
import { OrderConfirmModal } from '@/components/checkout/order-confirm-modal';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import {
  CheckoutApiError,
  checkoutFieldErrorsFromApi,
  FALLBACK_CHECKOUT_ZONES,
  fetchCheckoutDeliveryZones,
  saveOrderReceipt,
  submitCodCheckout,
  type CheckoutDeliveryZone,
  type CheckoutFieldErrors,
  type CheckoutFieldKey,
  type CheckoutFormValues,
  validateCheckoutForm,
  zoneSlugForDistrict,
} from '@/lib/checkout-client';
import { metaCartData } from '@/lib/meta/funnel-events';
import { trackMetaEvent } from '@/lib/meta/pixel-client';
import { useCheckoutCoupon } from '@/lib/use-checkout-coupon';
import {
  selectCartItemCount,
  selectCartSubtotalBdt,
  useCartStore,
  type CartItem,
  type CartItemInput,
} from '@/stores/cart-store';

/** Server-resolved `?buyNow=` deep link; `item` is null when the product can't be ordered. */
export interface BuyNowHandoff {
  readonly item: CartItemInput | null;
}

export interface CheckoutFormClientProps {
  buyNow?: BuyNowHandoff | null | undefined;
}

type FieldErrorKey = CheckoutFieldKey;
type FieldErrors = CheckoutFieldErrors;

const EMPTY_VALUES: CheckoutFormValues = {
  customerName: '',
  customerPhone: '',
  customerEmail: '',
  deliveryDistrict: '',
  deliveryThana: '',
  deliveryAddress: '',
  orderNotes: '',
};

function CheckoutSkeleton(): React.JSX.Element {
  return (
    <SkeletonRegion
      label="Loading checkout"
      className="mx-auto w-full max-w-[1440px] px-3 py-6 sm:px-6 sm:py-8 md:px-8 lg:px-12 lg:py-10 xl:px-20"
    >
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10 xl:gap-14">
        <div className="space-y-6">
          <Skeleton className="border-hairline h-[480px] rounded-[6px] border" />
          <Skeleton className="border-hairline h-[116px] rounded-[6px] border" />
          <Skeleton className="border-hairline h-[84px] rounded-[6px] border" />
        </div>
        <div className="space-y-4">
          <Skeleton className="border-hairline h-[132px] rounded-[6px] border" />
          <Skeleton className="border-hairline h-[260px] rounded-[6px] border" />
        </div>
      </div>
    </SkeletonRegion>
  );
}

export function CheckoutFormClient({ buyNow = null }: CheckoutFormClientProps): React.JSX.Element {
  const router = useRouter();
  const { user } = useStorefrontAuth();

  const items = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const closeCart = useCartStore((state) => state.closeCart);

  const [hasMounted, setHasMounted] = React.useState(false);

  const [zones, setZones] =
    React.useState<readonly CheckoutDeliveryZone[]>(FALLBACK_CHECKOUT_ZONES);

  const [values, setValues] = React.useState<CheckoutFormValues>(EMPTY_VALUES);
  const {
    customerName,
    customerPhone,
    customerEmail,
    deliveryDistrict,
    deliveryThana,
    deliveryAddress,
    orderNotes,
  } = values;
  /** Saved address the form was filled from; cleared once the customer edits a field by hand. */
  const [savedAddressId, setSavedAddressId] = React.useState<string | null>(null);
  // Latest district for the async address-book load (its callback is captured on mount).
  const deliveryDistrictRef = React.useRef(deliveryDistrict);
  deliveryDistrictRef.current = deliveryDistrict;

  const coupon = useCheckoutCoupon(items);
  const appliedCoupon = coupon.applied;

  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);

  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = React.useState(false);
  const [lastRemovedItem, setLastRemovedItem] = React.useState<CartItem | null>(null);

  const hasPrefilledUserRef = React.useRef(false);
  const hasHandledBuyNowRef = React.useRef(false);

  const fieldRefs: CheckoutFieldRefs = {
    nameInputRef: React.useRef<HTMLInputElement | null>(null),
    phoneInputRef: React.useRef<HTMLInputElement | null>(null),
    emailInputRef: React.useRef<HTMLInputElement | null>(null),
    districtTriggerRef: React.useRef<HTMLButtonElement | null>(null),
    thanaTriggerRef: React.useRef<HTMLButtonElement | null>(null),
    addressInputRef: React.useRef<HTMLInputElement | null>(null),
    notesInputRef: React.useRef<HTMLTextAreaElement | null>(null),
  };
  const submitButtonRef = React.useRef<HTMLButtonElement | null>(null);

  React.useEffect(() => {
    setHasMounted(true);
    closeCart();
  }, [closeCart]);

  React.useEffect(() => {
    if (!buyNow || hasHandledBuyNowRef.current) {
      return;
    }
    hasHandledBuyNowRef.current = true;

    if (buyNow.item) {
      addItem(buyNow.item, { openSidebar: false });
    } else {
      toast.error('That fragrance is not available to order right now.');
    }

    router.replace('/checkout', { scroll: false });
  }, [addItem, buyNow, router]);

  // Once per checkout visit, as soon as the bag (incl. a buy-now item) is non-empty.
  const hasTrackedCheckoutRef = React.useRef(false);
  React.useEffect(() => {
    if (!hasMounted || hasTrackedCheckoutRef.current || items.length === 0) return;
    hasTrackedCheckoutRef.current = true;
    trackMetaEvent('InitiateCheckout', metaCartData(items));
  }, [hasMounted, items]);

  React.useEffect(() => {
    const controller = new AbortController();
    void fetchCheckoutDeliveryZones(controller.signal).then((fetchedZones) => {
      if (!controller.signal.aborted) {
        setZones(fetchedZones);
      }
    });
    return () => controller.abort();
  }, []);

  React.useEffect(() => {
    if (!user || hasPrefilledUserRef.current) {
      return;
    }
    hasPrefilledUserRef.current = true;
    setValues((prev) => ({
      ...prev,
      customerName: prev.customerName.trim() ? prev.customerName : (user.fullName ?? ''),
      customerEmail: prev.customerEmail.trim() ? prev.customerEmail : (user.email ?? ''),
      customerPhone:
        prev.customerPhone.trim() || !user.phone
          ? prev.customerPhone
          : user.phone.startsWith('+88')
            ? user.phone.slice(3)
            : user.phone,
    }));
  }, [user]);

  const itemCount = selectCartItemCount(items);
  const subtotalBdt = selectCartSubtotalBdt(items);
  // The zone is set by the district and area, never picked by hand: no district, no zone yet.
  const selectedZoneSlug = zoneSlugForDistrict(deliveryDistrict, deliveryThana);
  const selectedZone: CheckoutDeliveryZone | null = selectedZoneSlug
    ? (zones.find((zone) => zone.slug === selectedZoneSlug) ??
      FALLBACK_CHECKOUT_ZONES.find((zone) => zone.slug === selectedZoneSlug) ??
      null)
    : null;
  const discountBdt = appliedCoupon?.discount ?? 0;
  const deliveryCharge = selectedZone?.charge ?? 0;
  const grandTotal = subtotalBdt - discountBdt + deliveryCharge;
  const totals: CheckoutTotals = {
    itemCount,
    subtotalBdt,
    discountBdt,
    deliveryCharge,
    grandTotal,
  };

  const clearFieldError = React.useCallback((key: FieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const setField = (key: CheckoutTextField, value: string): void => {
    if (key === 'deliveryAddress') setSavedAddressId(null);
    setValues((prev) => ({ ...prev, [key]: value }));
    clearFieldError(key);
  };

  const handleTurnstileToken = (token: string | undefined): void => {
    setTurnstileToken(token);
    clearFieldError('turnstile');
  };

  const fillFromSavedAddress = (address: CustomerAddress): void => {
    setSavedAddressId(address.id);
    setValues((prev) => ({
      ...prev,
      deliveryDistrict: address.district,
      deliveryThana: address.city,
      deliveryAddress: address.address,
    }));
    clearFieldError('deliveryDistrict');
    clearFieldError('deliveryCity');
    clearFieldError('deliveryAddress');
  };

  // Preselect the default saved address, unless the customer already started typing one.
  const handleSavedAddressesLoaded = (addresses: CustomerAddress[]): void => {
    const preferred = addresses.find((a) => a.isDefault) ?? addresses[0];
    if (preferred && !deliveryDistrictRef.current) fillFromSavedAddress(preferred);
  };

  const handleDistrictChange = (nextDistrict: string): void => {
    setSavedAddressId(null);
    setValues((prev) => ({ ...prev, deliveryDistrict: nextDistrict, deliveryThana: '' }));
    clearFieldError('deliveryDistrict');
    clearFieldError('deliveryCity');
  };

  const handleThanaChange = (nextThana: string): void => {
    setSavedAddressId(null);
    setValues((prev) => ({ ...prev, deliveryThana: nextThana }));
    clearFieldError('deliveryCity');
  };

  const handleRemoveItem = (item: CartItem): void => {
    setLastRemovedItem(item);
    removeItem(item.id);
  };

  const handleUndoRemove = (): void => {
    if (!lastRemovedItem) {
      return;
    }
    addItem(lastRemovedItem, { openSidebar: false });
    setLastRemovedItem(null);
  };

  const focusFirstError = (errors: FieldErrors): void => {
    const order: readonly {
      key: FieldErrorKey;
      ref: React.RefObject<HTMLInputElement | HTMLButtonElement | HTMLTextAreaElement | null>;
    }[] = [
      { key: 'customerName', ref: fieldRefs.nameInputRef },
      { key: 'customerPhone', ref: fieldRefs.phoneInputRef },
      { key: 'customerEmail', ref: fieldRefs.emailInputRef },
      { key: 'deliveryDistrict', ref: fieldRefs.districtTriggerRef },
      { key: 'deliveryCity', ref: fieldRefs.thanaTriggerRef },
      { key: 'deliveryAddress', ref: fieldRefs.addressInputRef },
      { key: 'orderNotes', ref: fieldRefs.notesInputRef },
    ];

    for (const entry of order) {
      if (errors[entry.key] && entry.ref.current) {
        entry.ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        entry.ref.current.focus({ preventScroll: true });
        break;
      }
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isSubmitting || items.length === 0) {
      return;
    }

    const errors = validateCheckoutForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstError(errors);
      return;
    }

    setFieldErrors({});
    setIsConfirmModalOpen(true);
  };

  const handleCloseConfirmModal = React.useCallback((): void => {
    if (isSubmitting) {
      return;
    }
    setIsConfirmModalOpen(false);
    window.setTimeout(() => {
      submitButtonRef.current?.focus();
    }, 0);
  }, [isSubmitting]);

  const handleConfirmOrderSubmit = async (): Promise<void> => {
    if (isSubmitting || items.length === 0 || !selectedZone) {
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const receipt = await submitCodCheckout({
        customerName: customerName.trim(),
        customerPhone,
        customerEmail: customerEmail.trim() || undefined,
        deliveryDistrict,
        deliveryCity: deliveryThana.trim(),
        deliveryAddress: deliveryAddress.trim(),
        deliveryZone: selectedZone,
        couponCode: appliedCoupon?.code ?? undefined,
        orderNotes: orderNotes.trim() || undefined,
        items,
        turnstileToken,
      });

      saveOrderReceipt(receipt);
      clearCart();
      setIsConfirmModalOpen(false);
      router.push(`/order-success/${encodeURIComponent(receipt.orderNumber)}`);
    } catch (error) {
      setIsConfirmModalOpen(false);
      if (error instanceof CheckoutApiError) {
        if (error.liveZones) {
          setZones(error.liveZones);
        }
        const apiFieldErrors = checkoutFieldErrorsFromApi(error.errors);
        if (Object.keys(apiFieldErrors).length > 0) {
          setFieldErrors(apiFieldErrors);
          focusFirstError(apiFieldErrors);
        }
        toast.error(error.message);
      } else {
        toast.error(
          'Something went wrong while placing your order. Please review your details and try again.',
        );
      }
      setTurnstileResetKey((prev) => prev + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!hasMounted) {
    return <CheckoutSkeleton />;
  }

  if (items.length === 0) {
    return (
      <section
        aria-label="Empty bag"
        className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-center px-4 py-16 text-center sm:px-6 sm:py-24"
      >
        {lastRemovedItem ? (
          <div className="border-hairline bg-surface-subtle mb-8 flex w-full max-w-[460px] items-center justify-between gap-3 rounded-[4px] border px-4 py-3 text-left">
            <p className="text-brand truncate font-sans text-[13.5px]">
              Removed <span className="font-medium">{lastRemovedItem.name}</span>
            </p>
            <button
              type="button"
              onClick={handleUndoRemove}
              className="text-brand hover:text-accent-gold ease-editorial focus-visible:outline-focus inline-flex shrink-0 cursor-pointer items-center gap-1.5 font-sans text-[13px] font-semibold underline underline-offset-4 transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
              <Undo2 aria-hidden="true" className="h-3.5 w-3.5" />
              Undo
            </button>
          </div>
        ) : null}

        <div className="bg-surface-subtle border-hairline flex h-16 w-16 items-center justify-center rounded-full border">
          <ShoppingBag aria-hidden="true" className="text-accent-gold h-7 w-7 stroke-[1.6]" />
        </div>

        <h1 className="text-brand mt-5 font-serif text-[32px] leading-[1.15] font-normal sm:text-[38px]">
          Your bag is empty
        </h1>

        <p className="text-secondary mt-3 max-w-[42ch] font-sans text-[14.5px] leading-[1.6]">
          Add an authentic fragrance bottle to your bag before completing Cash on Delivery checkout.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/shop"
            className="bg-accent-gold hover:bg-brand ease-editorial focus-visible:outline-focus inline-flex h-[46px] items-center justify-center rounded-[4px] px-7 font-sans text-[13.5px] font-semibold tracking-[0.06em] text-white uppercase transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            Explore Fragrances
          </Link>
          <Link
            href="/"
            className="border-input-border bg-surface-elevated text-brand hover:border-brand ease-editorial focus-visible:outline-focus inline-flex h-[46px] items-center justify-center rounded-[4px] border px-6 font-sans text-[13.5px] font-medium transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
          >
            Back to Home
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 py-5 sm:px-6 sm:py-8 md:px-8 lg:px-12 lg:py-10 xl:px-20">
      {/* Mobile Collapsible Order Summary Bar */}
      <CheckoutMobileSummary items={items} totals={totals} selectedZone={selectedZone} />

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10 xl:gap-14"
      >
        <div>
          <CheckoutShippingSection
            values={values}
            fieldErrors={fieldErrors}
            refs={fieldRefs}
            savedAddressId={savedAddressId}
            onFieldChange={setField}
            onDistrictChange={handleDistrictChange}
            onThanaChange={handleThanaChange}
            onSelectSavedAddress={fillFromSavedAddress}
            onSavedAddressesLoaded={handleSavedAddressesLoaded}
          />
          <CheckoutDeliveryPayment
            zones={zones}
            selectedZone={selectedZone}
            deliveryDistrict={deliveryDistrict}
            deliveryThana={deliveryThana}
          />
        </div>

        <CheckoutOrderAside
          items={items}
          totals={totals}
          selectedZone={selectedZone}
          coupon={coupon}
          isSubmitting={isSubmitting}
          lastRemovedItem={lastRemovedItem}
          onRemoveItem={handleRemoveItem}
          onUndoRemove={handleUndoRemove}
          onTurnstileToken={handleTurnstileToken}
          turnstileResetKey={turnstileResetKey}
          turnstileError={fieldErrors.turnstile}
          submitButtonRef={submitButtonRef}
        />
      </form>

      <OrderConfirmModal
        isOpen={isConfirmModalOpen}
        isSubmitting={isSubmitting}
        customerName={customerName.trim()}
        customerPhone={customerPhone.trim()}
        deliveryAddress={deliveryAddress.trim()}
        deliveryCity={deliveryThana.trim()}
        deliveryDistrict={deliveryDistrict}
        deliveryZoneName={selectedZone?.name ?? ''}
        estimatedDeliveryDays={selectedZone?.estimatedDeliveryDays ?? ''}
        items={items}
        itemCount={itemCount}
        subtotalBdt={subtotalBdt}
        discountBdt={discountBdt}
        deliveryChargeBdt={deliveryCharge}
        grandTotalBdt={grandTotal}
        appliedCoupon={appliedCoupon?.code ?? null}
        onCancel={handleCloseConfirmModal}
        onConfirm={() => void handleConfirmOrderSubmit()}
      />
    </div>
  );
}
