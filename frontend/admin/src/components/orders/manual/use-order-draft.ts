'use client';

import * as React from 'react';
import { flushSync } from 'react-dom';
import type { OrderEditDraft, OrderEditFieldErrors } from '@/lib/order-edit';

/** Which error(s) each draft field owns. */
const FIELD_ERROR_KEYS: Record<keyof OrderEditDraft, ReadonlyArray<keyof OrderEditFieldErrors>> = {
  courierNote: ['courierNote'],
  customerName: ['customerName'],
  customerPhone: ['customerPhone', 'blocklistOverrideReason'],
  customerEmail: ['customerEmail'],
  deliveryAddress: ['deliveryAddress'],
  deliveryDistrict: ['deliveryDistrict', 'deliveryZoneId'],
  deliveryCity: ['deliveryCity'],
  items: ['items'],
  source: ['source'],
  initialStatus: ['initialStatus'],
  discountType: ['discount'],
  discountValue: ['discount'],
  deliveryOverride: ['deliveryChargeOverride'],
  note: ['note'],
  blocklistOverrideReason: ['blocklistOverrideReason'],
  orderDate: ['orderDate'],
};

export type UpdateOrderDraft = (patch: Partial<OrderEditDraft>) => void;

/** Manual order / edit form state: the draft, its field errors and the unsaved-changes guard. */
export function useOrderDraft(initial: () => OrderEditDraft) {
  const [draft, setDraft] = React.useState<OrderEditDraft>(initial);
  const [errors, setErrors] = React.useState<OrderEditFieldErrors>({});
  const [dirty, setDirty] = React.useState(false);
  /** Set once the order is saved, so leaving does not warn. */
  const leavingRef = React.useRef(false);

  const update: UpdateOrderDraft = React.useCallback((patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    // Editing a field clears its error; the rest stay until the next submit.
    const cleared = Object.keys(patch).flatMap(
      (key) => FIELD_ERROR_KEYS[key as keyof OrderEditDraft],
    );
    setErrors((prev) => {
      if (!cleared.some((key) => prev[key])) return prev;
      const next = { ...prev };
      for (const key of cleared) delete next[key];
      return next;
    });
  }, []);

  /** Shows errors and moves focus to the banner, rendered first so it exists on the first failure. */
  const showErrors = React.useCallback((next: OrderEditFieldErrors): void => {
    flushSync(() => setErrors(next));
    document.getElementById('manual-order-errors')?.focus();
  }, []);

  // Warn before closing the tab with an unfinished order.
  React.useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (leavingRef.current) return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  return { draft, update, errors, setErrors, showErrors, leavingRef };
}
