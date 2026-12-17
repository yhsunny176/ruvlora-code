'use client';

import * as React from 'react';
import { previewCheckoutCoupon, type CheckoutCouponPreview } from '@/lib/checkout-client';
import type { CartItem } from '@/stores/cart-store';

export interface CheckoutCoupon {
  readonly input: string;
  readonly applied: CheckoutCouponPreview | null;
  readonly isApplying: boolean;
  readonly error: string | null;
  readonly setInput: (value: string) => void;
  readonly apply: () => void;
  readonly remove: () => void;
}

/**
 * Coupon state for checkout. The discount depends on the bag, so the requested code is
 * re-checked whenever items or quantities change; a response for an older bag or an older
 * request is dropped (F-36).
 */
export function useCheckoutCoupon(items: readonly CartItem[]): CheckoutCoupon {
  const [input, setInputState] = React.useState('');
  // A new object per apply, so applying the same code again re-runs the check.
  const [request, setRequest] = React.useState<{ code: string } | null>(null);
  const [applied, setApplied] = React.useState<CheckoutCouponPreview | null>(null);
  const [isApplying, setIsApplying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cartKey = items.map((item) => `${item.variantId}:${item.quantity}`).join('|');
  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  const appliedRef = React.useRef(applied);
  appliedRef.current = applied;

  React.useEffect(() => {
    if (!request) {
      setIsApplying(false);
      return;
    }
    if (itemsRef.current.length === 0) {
      setApplied(null);
      setIsApplying(false);
      return;
    }
    const rechecking = appliedRef.current?.code === request.code;
    let cancelled = false;
    setIsApplying(true);
    previewCheckoutCoupon(request.code, itemsRef.current)
      .then((preview) => {
        if (!cancelled) setApplied(preview);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setApplied(null);
        setRequest(null);
        setError(
          err instanceof Error && err.message
            ? err.message
            : rechecking
              ? 'This coupon no longer applies.'
              : 'This coupon could not be applied.',
        );
      })
      .finally(() => {
        if (!cancelled) setIsApplying(false);
      });
    return () => {
      cancelled = true;
    };
  }, [request, cartKey]);

  const apply = (): void => {
    if (isApplying) return;
    const cleaned = input.trim().toUpperCase();
    if (!cleaned) {
      setError('Enter a coupon code to apply.');
      return;
    }
    if (cleaned.length < 3 || cleaned.length > 32) {
      setError('Coupon code must be between 3 and 32 characters.');
      return;
    }
    setError(null);
    setInputState(cleaned);
    setRequest({ code: cleaned });
  };

  const remove = (): void => {
    setRequest(null);
    setApplied(null);
    setInputState('');
    setError(null);
  };

  const setInput = (value: string): void => {
    setInputState(value);
    setError(null);
  };

  return { input, applied, isApplying, error, setInput, apply, remove };
}
