'use client';

import * as React from 'react';
import { Skeleton, SkeletonRegion } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Undo2,
  X,
} from 'lucide-react';
import type { CustomerAddress } from '@ruvlora/shared';
import { SavedAddresses } from '@/components/account/saved-addresses';
import { TurnstileField } from '@/components/auth/turnstile-field';
import { CheckoutItemCard } from '@/components/checkout/checkout-item-card';
import { CheckoutSelect } from '@/components/checkout/checkout-select';
import { OrderConfirmModal } from '@/components/checkout/order-confirm-modal';
import { useStorefrontAuth } from '@/components/providers/auth-provider';
import {
  BANGLADESH_DISTRICTS,
  getUpazilasForDistrict,
  isValidBangladeshPhone,
} from '@/lib/bangladesh-locations';
import {
  CheckoutApiError,
  FALLBACK_CHECKOUT_ZONES,
  fetchCheckoutDeliveryZones,
  previewCheckoutCoupon,
  saveOrderReceipt,
  submitCodCheckout,
  type CheckoutCouponPreview,
  type CheckoutDeliveryZone,
  zoneSlugForDistrict,
} from '@/lib/checkout-client';
import { metaCartData } from '@/lib/meta/funnel-events';
import { trackMetaEvent } from '@/lib/meta/pixel-client';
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

type FieldErrorKey =
  | 'customerName'
  | 'customerPhone'
  | 'customerEmail'
  | 'deliveryDistrict'
  | 'deliveryCity'
  | 'deliveryAddress'
  | 'orderNotes'
  | 'turnstile';

type FieldErrors = Partial<Record<FieldErrorKey, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const incrementQuantity = useCartStore((state) => state.incrementQuantity);
  const decrementQuantity = useCartStore((state) => state.decrementQuantity);
  const clearCart = useCartStore((state) => state.clearCart);
  const closeCart = useCartStore((state) => state.closeCart);

  const [hasMounted, setHasMounted] = React.useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = React.useState(false);

  const [zones, setZones] =
    React.useState<readonly CheckoutDeliveryZone[]>(FALLBACK_CHECKOUT_ZONES);

  const [customerName, setCustomerName] = React.useState('');
  const [customerPhone, setCustomerPhone] = React.useState('');
  const [customerEmail, setCustomerEmail] = React.useState('');
  const [deliveryDistrict, setDeliveryDistrict] = React.useState('');
  const [deliveryThana, setDeliveryThana] = React.useState('');
  const [deliveryAddress, setDeliveryAddress] = React.useState('');
  /** Saved address the form was filled from; cleared once the customer edits a field by hand. */
  const [savedAddressId, setSavedAddressId] = React.useState<string | null>(null);
  // Latest district for the async address-book load (its callback is captured on mount).
  const deliveryDistrictRef = React.useRef(deliveryDistrict);
  deliveryDistrictRef.current = deliveryDistrict;
  const [showOrderNotes, setShowOrderNotes] = React.useState(false);
  const [orderNotes, setOrderNotes] = React.useState('');

  const [couponInput, setCouponInput] = React.useState('');
  const [appliedCoupon, setAppliedCoupon] = React.useState<CheckoutCouponPreview | null>(null);
  const [isApplyingCoupon, setIsApplyingCoupon] = React.useState(false);
  const [couponError, setCouponError] = React.useState<string | null>(null);

  const [turnstileToken, setTurnstileToken] = React.useState<string | undefined>(undefined);
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);

  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = React.useState(false);
  const [lastRemovedItem, setLastRemovedItem] = React.useState<CartItem | null>(null);

  const hasPrefilledUserRef = React.useRef(false);
  const hasHandledBuyNowRef = React.useRef(false);

  const nameInputRef = React.useRef<HTMLInputElement | null>(null);
  const phoneInputRef = React.useRef<HTMLInputElement | null>(null);
  const emailInputRef = React.useRef<HTMLInputElement | null>(null);
  const districtTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const thanaTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const addressInputRef = React.useRef<HTMLInputElement | null>(null);
  const notesInputRef = React.useRef<HTMLTextAreaElement | null>(null);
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
      if (!controller.signal.aborted && fetchedZones.length === 3) {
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
    setCustomerName((prev) => (prev.trim() ? prev : (user.fullName ?? '')));
    setCustomerEmail((prev) => (prev.trim() ? prev : (user.email ?? '')));
    setCustomerPhone((prev) => {
      if (prev.trim() || !user.phone) {
        return prev;
      }
      return user.phone.startsWith('+88') ? user.phone.slice(3) : user.phone;
    });
  }, [user]);

  const upazilaOptions = React.useMemo(
    () => getUpazilasForDistrict(deliveryDistrict),
    [deliveryDistrict],
  );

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

  const fillFromSavedAddress = (address: CustomerAddress): void => {
    setSavedAddressId(address.id);
    setDeliveryDistrict(address.district);
    setDeliveryThana(address.city);
    setDeliveryAddress(address.address);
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
    setDeliveryDistrict(nextDistrict);
    setDeliveryThana('');
    clearFieldError('deliveryDistrict');
    clearFieldError('deliveryCity');
  };

  const handleThanaChange = (nextThana: string): void => {
    setSavedAddressId(null);
    setDeliveryThana(nextThana);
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
    addItem(
      {
        id: lastRemovedItem.id,
        productId: lastRemovedItem.productId,
        variantId: lastRemovedItem.variantId,
        slug: lastRemovedItem.slug,
        name: lastRemovedItem.name,
        brand: lastRemovedItem.brand,
        concentration: lastRemovedItem.concentration,
        sizeMl: lastRemovedItem.sizeMl,
        formatLabel: lastRemovedItem.formatLabel,
        priceBdt: lastRemovedItem.priceBdt,
        compareAtPriceBdt: lastRemovedItem.compareAtPriceBdt,
        imageSrc: lastRemovedItem.imageSrc,
        imageAlt: lastRemovedItem.imageAlt,
        quantity: lastRemovedItem.quantity,
        maxStock: lastRemovedItem.maxStock,
      },
      { openSidebar: false },
    );
    setLastRemovedItem(null);
  };

  const handleApplyCoupon = (): void => {
    const cleaned = couponInput.trim().toUpperCase();
    if (!cleaned) {
      setCouponError('Enter a coupon code to apply.');
      return;
    }
    if (cleaned.length < 3 || cleaned.length > 32) {
      setCouponError('Coupon code must be between 3 and 32 characters.');
      return;
    }
    setCouponError(null);
    setCouponInput(cleaned);
    setIsApplyingCoupon(true);
    previewCheckoutCoupon(cleaned, items)
      .then((preview) => setAppliedCoupon(preview))
      .catch((error: unknown) => {
        setAppliedCoupon(null);
        setCouponError(
          error instanceof Error && error.message
            ? error.message
            : 'This coupon could not be applied.',
        );
      })
      .finally(() => setIsApplyingCoupon(false));
  };

  // The discount depends on the bag: re-check the applied code whenever items or quantities change.
  const cartKey = items.map((item) => `${item.variantId}:${item.quantity}`).join('|');
  const appliedCodeRef = React.useRef<string | null>(null);
  appliedCodeRef.current = appliedCoupon?.code ?? null;
  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  React.useEffect(() => {
    const code = appliedCodeRef.current;
    if (!code) return;
    if (itemsRef.current.length === 0) {
      setAppliedCoupon(null);
      return;
    }
    let cancelled = false;
    previewCheckoutCoupon(code, itemsRef.current)
      .then((preview) => {
        if (!cancelled) setAppliedCoupon(preview);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setAppliedCoupon(null);
        setCouponError(
          error instanceof Error && error.message
            ? error.message
            : 'This coupon no longer applies.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [cartKey]);

  const handleRemoveCoupon = (): void => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError(null);
  };

  const focusFirstError = (errors: FieldErrors): void => {
    const order: readonly {
      key: FieldErrorKey;
      ref: React.RefObject<HTMLInputElement | HTMLButtonElement | HTMLTextAreaElement | null>;
    }[] = [
      { key: 'customerName', ref: nameInputRef },
      { key: 'customerPhone', ref: phoneInputRef },
      { key: 'customerEmail', ref: emailInputRef },
      { key: 'deliveryDistrict', ref: districtTriggerRef },
      { key: 'deliveryCity', ref: thanaTriggerRef },
      { key: 'deliveryAddress', ref: addressInputRef },
      { key: 'orderNotes', ref: notesInputRef },
    ];

    for (const entry of order) {
      if (errors[entry.key] && entry.ref.current) {
        entry.ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        entry.ref.current.focus({ preventScroll: true });
        break;
      }
    }
  };

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {};
    const trimmedName = customerName.trim();
    const trimmedEmail = customerEmail.trim();
    const trimmedThana = deliveryThana.trim();
    const trimmedAddress = deliveryAddress.trim();

    if (trimmedName.length < 2) {
      errors.customerName = 'Please enter your full name (at least 2 characters).';
    } else if (trimmedName.length > 100) {
      errors.customerName = 'Name cannot exceed 100 characters.';
    }

    if (!isValidBangladeshPhone(customerPhone)) {
      errors.customerPhone = 'Enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX).';
    }

    if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
      errors.customerEmail = 'Enter a valid email address or leave this field blank.';
    }

    if (!deliveryDistrict.trim()) {
      errors.deliveryDistrict = 'Select your delivery district.';
    }

    if (!trimmedThana) {
      errors.deliveryCity = 'Select your Thana or Upazila.';
    }

    if (trimmedAddress.length < 5) {
      errors.deliveryAddress = 'Enter your detailed street address (road, house number, and flat).';
    }

    if (orderNotes.trim().length > 500) {
      errors.orderNotes = 'Delivery instructions cannot exceed 500 characters.';
    }

    return errors;
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isSubmitting || items.length === 0) {
      return;
    }

    const errors = validateForm();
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
        const apiFieldErrors: FieldErrors = {};
        if (error.errors) {
          for (const issue of error.errors) {
            const field = issue.field as FieldErrorKey;
            if (
              field === 'customerName' ||
              field === 'customerPhone' ||
              field === 'customerEmail' ||
              field === 'deliveryCity' ||
              field === 'deliveryAddress' ||
              field === 'orderNotes' ||
              field === 'turnstile'
            ) {
              apiFieldErrors[field] = issue.message;
            }
          }
        }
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
      <div className="border-hairline bg-surface-subtle mb-6 overflow-hidden rounded-[6px] border lg:hidden">
        <button
          type="button"
          aria-expanded={mobileSummaryOpen}
          aria-controls="mobile-order-summary-panel"
          onClick={() => setMobileSummaryOpen((prev) => !prev)}
          className="focus-visible:outline-focus flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
        >
          <span className="text-brand inline-flex items-center gap-2 font-sans text-[14px] font-medium">
            <ShoppingBag aria-hidden="true" className="text-accent-gold h-4 w-4 shrink-0" />
            <span>
              Order Summary ({itemCount} {itemCount === 1 ? 'item' : 'items'})
            </span>
            {mobileSummaryOpen ? (
              <ChevronUp aria-hidden="true" className="text-secondary h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown aria-hidden="true" className="text-secondary h-4 w-4 shrink-0" />
            )}
          </span>
          <span className="text-brand font-sans text-[15px] font-semibold tabular-nums">
            BDT {grandTotal.toLocaleString('en-US')}
          </span>
        </button>

        {mobileSummaryOpen ? (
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

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10 xl:gap-14"
      >
        {/* LEFT COLUMN: Shipping Details, Delivery Area, Payment Method */}
        <div>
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
                  ref={nameInputRef}
                  id="checkout-name"
                  name="customerName"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={customerName}
                  aria-invalid={Boolean(fieldErrors.customerName)}
                  aria-describedby={fieldErrors.customerName ? 'checkout-name-error' : undefined}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    clearFieldError('customerName');
                  }}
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
                    ref={phoneInputRef}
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
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      clearFieldError('customerPhone');
                    }}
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
                  ref={emailInputRef}
                  id="checkout-email"
                  name="customerEmail"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={customerEmail}
                  aria-invalid={Boolean(fieldErrors.customerEmail)}
                  aria-describedby={fieldErrors.customerEmail ? 'checkout-email-error' : undefined}
                  onChange={(e) => {
                    setCustomerEmail(e.target.value);
                    clearFieldError('customerEmail');
                  }}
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
                      onSelect={fillFromSavedAddress}
                      onLoaded={handleSavedAddressesLoaded}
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
                      onChange={handleDistrictChange}
                      triggerRef={districtTriggerRef}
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
                      onChange={handleThanaChange}
                      triggerRef={thanaTriggerRef}
                    />
                    {fieldErrors.deliveryCity ? (
                      <p className="text-badge-discount mt-1 text-[12px]">
                        {fieldErrors.deliveryCity}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3">
                  <label htmlFor="checkout-address" className="sr-only">
                    Street Address
                  </label>
                  <input
                    ref={addressInputRef}
                    id="checkout-address"
                    name="deliveryAddress"
                    type="text"
                    required
                    autoComplete="street-address"
                    placeholder="Road Name, House Name / Number, Flat / Sector"
                    value={deliveryAddress}
                    aria-invalid={Boolean(fieldErrors.deliveryAddress)}
                    aria-describedby={
                      fieldErrors.deliveryAddress ? 'checkout-address-error' : undefined
                    }
                    onChange={(e) => {
                      setSavedAddressId(null);
                      setDeliveryAddress(e.target.value);
                      clearFieldError('deliveryAddress');
                    }}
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
                          setOrderNotes('');
                          clearFieldError('orderNotes');
                        }}
                        className="text-secondary hover:text-brand inline-flex cursor-pointer items-center gap-1 font-sans text-[12px]"
                      >
                        <X aria-hidden="true" className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                    <textarea
                      ref={notesInputRef}
                      id="checkout-notes"
                      name="orderNotes"
                      rows={2}
                      maxLength={500}
                      placeholder="Landmark, preferred call window, or gate instructions"
                      value={orderNotes}
                      onChange={(e) => {
                        setOrderNotes(e.target.value);
                        clearFieldError('orderNotes');
                      }}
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
        </div>

        {/* RIGHT COLUMN: Order Confirmation, Items, Order Summary, Coupon, Turnstile, Confirm CTA */}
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
                onRemove={handleRemoveItem}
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
                onClick={handleUndoRemove}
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
                value={couponInput}
                disabled={isSubmitting}
                placeholder="Your Coupon Code here"
                onChange={(e) => {
                  setCouponInput(e.target.value);
                  setCouponError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyCoupon();
                  }
                }}
                className="border-input-border bg-surface-elevated text-brand placeholder:text-placeholder focus:border-focus h-[46px] min-w-0 flex-1 rounded-[4px] border px-3.5 font-sans text-[14px] uppercase transition-colors duration-150 placeholder:normal-case focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                disabled={isSubmitting || isApplyingCoupon}
                aria-busy={isApplyingCoupon || undefined}
                onClick={handleApplyCoupon}
                className="bg-brand hover:bg-accent-gold ease-editorial focus-visible:outline-focus h-[46px] shrink-0 cursor-pointer rounded-[4px] px-6 font-sans text-[13px] font-medium tracking-[0.06em] text-white uppercase transition-colors duration-[250ms] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
              >
                {isApplyingCoupon ? 'CHECKING…' : 'APPLY'}
              </button>
            </div>

            {couponError ? (
              <p role="alert" className="text-badge-discount mt-1.5 font-sans text-[12px]">
                {couponError}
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
                  onClick={handleRemoveCoupon}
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
              onTokenChange={(token) => {
                setTurnstileToken(token);
                clearFieldError('turnstile');
              }}
              resetKey={turnstileResetKey}
              error={fieldErrors.turnstile}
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
