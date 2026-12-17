import {
  AdminOrderEditDetailsSchema,
  AdminOrderEditItemsSchema,
  toLocalBdPhone,
  type AdminOrderDetail,
  type AdminOrderEditDetailsInput,
  type AdminOrderEditItemsInput,
  type AdminVariantSearchItem,
} from '@ruvlora/shared';
import {
  emptyManualOrderDraft,
  giftAwareItem,
  giftPriceError,
  giftUnitPrice,
  lineMaxQuantity,
  type ManualOrderDraft,
  type ManualOrderFieldErrors,
  type ManualOrderZone,
} from './manual-order';
import { toDateTimeLocal } from './order-date';

/** Statuses in which products, discount and delivery charge can still change (API rule). */
export const ITEM_EDITABLE_STATUSES: ReadonlySet<string> = new Set([
  'pending',
  'confirmed',
  'processing',
]);

/** Manual order form state plus the courier note (only shown when editing). */
export type OrderEditDraft = ManualOrderDraft & { courierNote: string };

export type OrderEditFieldErrors = ManualOrderFieldErrors & { courierNote?: string | undefined };

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Form state for an existing order. Lines keep the price they were sold at; each line may go
 * up to current stock plus what the order already holds.
 */
export function draftFromOrder(
  order: AdminOrderDetail,
  currentVariants: readonly AdminVariantSearchItem[],
): OrderEditDraft {
  const byId = new Map(currentVariants.map((v) => [v.variantId, v]));
  // Paid and gift lines of one variant share stock: each may use what both hold.
  const heldByVariant = new Map<string, number>();
  for (const item of order.items) {
    heldByVariant.set(item.variantId, (heldByVariant.get(item.variantId) ?? 0) + item.quantity);
  }
  const productDiscount = order.items.reduce(
    (sum, item) =>
      item.originalUnitPrice === null || item.isGift
        ? sum
        : sum + Math.max(0, item.originalUnitPrice - item.unitPrice) * item.quantity,
    0,
  );
  const extraDiscount = round2(Math.max(0, order.discountTotal - productDiscount));

  return {
    ...emptyManualOrderDraft(),
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail ?? '',
    deliveryAddress: order.deliveryAddress,
    deliveryDistrict: order.deliveryDistrict ?? '',
    deliveryCity: order.deliveryCity,
    items: order.items.map((item) => {
      const now = byId.get(item.variantId);
      return {
        quantity: item.quantity,
        isGift: item.isGift,
        // A gift sold at a special price keeps it; ৳0 = free.
        giftPrice: item.isGift && item.unitPrice > 0 ? String(item.unitPrice) : undefined,
        variant: {
          variantId: item.variantId,
          productId: now?.productId ?? item.variantId,
          productName: item.productName,
          brandName: now?.brandName ?? null,
          variantLabel: item.variantLabel,
          sku: item.sku,
          unitPrice: item.unitPrice,
          originalUnitPrice: item.originalUnitPrice ?? item.unitPrice,
          stock: (now?.stock ?? 0) + (heldByVariant.get(item.variantId) ?? item.quantity),
          productPublished: now?.productPublished ?? false,
          image: now?.image ?? null,
        },
      };
    }),
    source: order.source === 'web' ? 'other' : order.source,
    initialStatus: order.status === 'pending' ? 'pending' : 'confirmed',
    discountType: extraDiscount > 0 ? 'fixed_amount' : 'none',
    discountValue: extraDiscount > 0 ? String(extraDiscount) : '',
    deliveryOverride: String(order.deliveryCharge),
    note: order.adminNotes ?? '',
    courierNote: order.courierNotes ?? '',
    orderDate: toDateTimeLocal(new Date(order.createdAt)),
  };
}

export type OrderEditRequests =
  | {
      ok: true;
      /** PATCH /admin/orders/:id when details changed. */
      details?: AdminOrderEditDetailsInput;
      /** PUT /admin/orders/:id/items when products, discount or charge changed. */
      items?: AdminOrderEditItemsInput;
    }
  | { ok: false; errors: OrderEditFieldErrors };

const sameItems = (a: OrderEditDraft['items'], b: OrderEditDraft['items']): boolean =>
  a.length === b.length &&
  a.every(
    (line, i) =>
      line.variant.variantId === b[i]?.variant.variantId &&
      line.quantity === b[i]?.quantity &&
      Boolean(line.isGift) === Boolean(b[i]?.isGift) &&
      (line.giftPrice?.trim() ?? null) === (b[i]?.giftPrice?.trim() ?? null),
  );

const parseAmount = (value: string): number | null => {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** Works out what changed and validates it with the shared schemas. */
export function buildOrderEditRequests(
  draft: OrderEditDraft,
  initial: OrderEditDraft,
  order: AdminOrderDetail,
  zones: readonly ManualOrderZone[],
): OrderEditRequests {
  void zones; // zone is resolved by the API from the district
  const errors: OrderEditFieldErrors = {};

  // --- Details ---------------------------------------------------------------------------
  const details: Record<string, unknown> = {};
  const changedText = (key: keyof OrderEditDraft): boolean =>
    String(draft[key]).trim() !== String(initial[key]).trim();
  if (changedText('customerName')) details.customerName = draft.customerName;
  if (toLocalBdPhone(draft.customerPhone.trim()) !== toLocalBdPhone(initial.customerPhone.trim())) {
    details.customerPhone = draft.customerPhone;
  }
  if (changedText('customerEmail')) details.customerEmail = draft.customerEmail;
  if (changedText('deliveryAddress')) details.deliveryAddress = draft.deliveryAddress;
  if (changedText('deliveryCity')) details.deliveryCity = draft.deliveryCity;
  if (draft.deliveryDistrict && changedText('deliveryDistrict')) {
    details.deliveryDistrict = draft.deliveryDistrict;
  }
  if (changedText('note')) details.adminNotes = draft.note;
  if (changedText('courierNote')) details.courierNotes = draft.courierNote;
  if (draft.orderDate !== initial.orderDate) {
    const date = new Date(draft.orderDate);
    if (!draft.orderDate) errors.orderDate = 'Pick the order date and time';
    else if (Number.isNaN(date.getTime())) errors.orderDate = 'Enter a valid date and time';
    else details.orderDate = date.toISOString();
  }

  let detailsPayload: AdminOrderEditDetailsInput | undefined;
  if (Object.keys(details).length > 0) {
    const parsed = AdminOrderEditDetailsSchema.safeParse(details);
    if (parsed.success) {
      detailsPayload = details as AdminOrderEditDetailsInput;
    } else {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        const field = (
          key === 'adminNotes' ? 'note' : key === 'courierNotes' ? 'courierNote' : key
        ) as keyof OrderEditFieldErrors;
        if (field && !errors[field]) errors[field] = issue.message;
      }
    }
  }

  // --- Items, discount, delivery charge ---------------------------------------------------
  const itemsChanged = !sameItems(draft.items, initial.items);
  const discountChanged =
    draft.discountType !== initial.discountType ||
    (draft.discountType !== 'none' && draft.discountValue.trim() !== initial.discountValue.trim());
  const override = parseAmount(draft.deliveryOverride);
  const chargeChanged =
    draft.deliveryOverride.trim() !== '' &&
    draft.deliveryOverride.trim() !== initial.deliveryOverride.trim();

  let itemsPayload: AdminOrderEditItemsInput | undefined;
  if (itemsChanged || discountChanged || chargeChanged) {
    if (!ITEM_EDITABLE_STATUSES.has(order.status)) {
      errors.items = `Products and prices can only change while the order is Pending, Confirmed or Processing (it is ${order.status}).`;
    } else {
      const discountValue = parseAmount(draft.discountValue);
      if (draft.discountType !== 'none' && (discountValue === null || discountValue <= 0)) {
        errors.discount = 'Enter a discount above 0, or choose no discount';
      }
      if (chargeChanged && (override === null || override < 0)) {
        errors.deliveryChargeOverride = 'Enter 0 or more';
      }
      const candidate: AdminOrderEditItemsInput = {
        items: draft.items.map(giftAwareItem),
        discount:
          draft.discountType === 'none' || discountValue === null
            ? null
            : { type: draft.discountType, value: discountValue },
        ...(chargeChanged && override !== null ? { deliveryCharge: override } : {}),
      };
      const parsed = AdminOrderEditItemsSchema.safeParse(candidate);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? '') as keyof OrderEditFieldErrors;
          if (key && !errors[key]) errors[key] = issue.message;
        }
      }
      const badGift = draft.items.find((line) => line.isGift && giftUnitPrice(line) === null);
      if (badGift && !errors.items) errors.items = giftPriceError(badGift);
      const overStock = draft.items.find(
        (line) => line.quantity > lineMaxQuantity(draft.items, line),
      );
      if (overStock && !errors.items) {
        const { variant } = overStock;
        const shared = draft.items.some(
          (l) => l !== overStock && l.variant.variantId === variant.variantId,
        );
        errors.items = `${variant.productName} (${variant.variantLabel}): only ${variant.stock} in stock${shared ? ' (paid and gift together)' : ''}`;
      }
      itemsPayload = candidate;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    ...(detailsPayload ? { details: detailsPayload } : {}),
    ...(itemsPayload ? { items: itemsPayload } : {}),
  };
}

/**
 * Sends an edit as its two API calls, details first. `saved` remembers details already
 * stored, so a retry after a products failure sends only what is left. An items error
 * after stored details gets `detailsSaved: true` so the form can say what was kept.
 */
export async function sendOrderEdit(
  requests: { details?: AdminOrderEditDetailsInput; items?: AdminOrderEditItemsInput },
  send: {
    details: (details: AdminOrderEditDetailsInput) => Promise<unknown>;
    items: (items: AdminOrderEditItemsInput) => Promise<unknown>;
  },
  saved: { details: string | null },
): Promise<void> {
  const key = requests.details ? JSON.stringify(requests.details) : null;
  if (requests.details && key !== saved.details) {
    await send.details(requests.details);
    saved.details = key;
  }
  if (!requests.items) return;
  try {
    await send.items(requests.items);
  } catch (error) {
    if (key !== null && error instanceof Error) Object.assign(error, { detailsSaved: true });
    throw error;
  }
}
