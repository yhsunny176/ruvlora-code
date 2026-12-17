import {
  AdminManualOrderSchema,
  BANGLADESH_DISTRICTS,
  BangladeshPhoneRegex,
  toLocalBdPhone,
  type AdminCustomerSuggestion,
  zoneKindForDistrict,
  zoneKindForZoneName,
  type AdminManualOrderInput,
  type AdminVariantSearchItem,
  type ManualOrderSource,
} from '@ruvlora/shared';
import { formatBdt } from './utils';

export interface ManualOrderZone {
  id: string;
  name: string;
  charge: string | number;
  isActive: boolean;
}

export interface ManualOrderLine {
  variant: AdminVariantSearchItem;
  quantity: number;
  /** Gift line; a variant may have one paid and one gift line. */
  isGift?: boolean | undefined;
  /** Gift at a special price (as typed); undefined = free. Ignored on paid lines. */
  giftPrice?: string | undefined;
}

/** A gift's price per unit: 0 when free, the typed price, or null when that is not valid. */
export function giftUnitPrice(line: ManualOrderLine): number | null {
  if (line.giftPrice === undefined) return 0;
  const text = line.giftPrice.trim();
  const price = Number(text);
  if (!text || !Number.isFinite(price) || price < 0 || price > line.variant.originalUnitPrice) {
    return null;
  }
  return price;
}

/** Most this line can take: the variant's stock less its other line in the order, max 50. */
export function lineMaxQuantity(items: readonly ManualOrderLine[], line: ManualOrderLine): number {
  const other = items
    .filter((l) => l !== line && l.variant.variantId === line.variant.variantId)
    .reduce((sum, l) => sum + l.quantity, 0);
  return Math.max(0, Math.min(line.variant.stock - other, 50));
}

/** Form state for /orders/new (strings where the admin types numbers). */
export interface ManualOrderDraft {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  deliveryDistrict: string;
  deliveryCity: string;
  items: ManualOrderLine[];
  source: ManualOrderSource;
  initialStatus: 'pending' | 'confirmed';
  discountType: 'none' | 'percentage' | 'fixed_amount';
  discountValue: string;
  /** Empty = use the zone charge. */
  deliveryOverride: string;
  note: string;
  blocklistOverrideReason: string;
  /** `<input type="datetime-local">` value in the admin's time zone; empty = now. */
  orderDate: string;
}

export function emptyManualOrderDraft(): ManualOrderDraft {
  return {
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    deliveryAddress: '',
    deliveryDistrict: '',
    deliveryCity: '',
    items: [],
    source: 'phone',
    initialStatus: 'confirmed',
    discountType: 'none',
    discountValue: '',
    deliveryOverride: '',
    note: '',
    blocklistOverrideReason: '',
    orderDate: '',
  };
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * The active zone the address belongs to: Dhaka city -> Inside Dhaka; Savar, Keraniganj,
 * Dhamrai, Dohar, Nawabganj, Gazipur, Narayanganj -> Sub Dhaka; others -> Outside Dhaka.
 */
export function zoneForDistrict(
  district: string,
  area: string,
  zones: readonly ManualOrderZone[],
): ManualOrderZone | null {
  const kind = zoneKindForDistrict(district, area);
  if (!kind) return null;
  return zones.find((zone) => zone.isActive && zoneKindForZoneName(zone.name) === kind) ?? null;
}

const parseAmount = (value: string): number | null => {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export interface ManualOrderSummary {
  units: number;
  /** After product discounts (what the server charges per item). */
  subtotal: number;
  /** Product discounts already inside the subtotal, for display. */
  productDiscount: number;
  /** The admin's extra discount on the subtotal. */
  extraDiscount: number;
  /** Null until a district (zone) is chosen and no override is set. */
  delivery: number | null;
  total: number;
  /** Gift units (inside `units`) and their catalog worth (never a discount). */
  giftUnits: number;
  giftWorth: number;
  /** What the gifts are charged (special prices); already inside `subtotal`. */
  giftTotal: number;
}

/** Live totals using the same rules as the API's order placement. */
export function computeManualOrderSummary(
  draft: ManualOrderDraft,
  zones: readonly ManualOrderZone[],
): ManualOrderSummary {
  let subtotal = 0;
  let productDiscount = 0;
  let units = 0;
  let giftUnits = 0;
  let giftWorth = 0;
  let giftTotal = 0;
  for (const line of draft.items) {
    const { variant, quantity, isGift } = line;
    units += quantity;
    if (isGift) {
      giftUnits += quantity;
      giftWorth += variant.originalUnitPrice * quantity;
      giftTotal += (giftUnitPrice(line) ?? 0) * quantity;
      continue;
    }
    subtotal += variant.unitPrice * quantity;
    productDiscount += Math.max(0, variant.originalUnitPrice - variant.unitPrice) * quantity;
  }
  subtotal = round2(subtotal + giftTotal);

  const discountValue = parseAmount(draft.discountValue) ?? 0;
  let extraDiscount = 0;
  if (draft.discountType !== 'none' && discountValue > 0) {
    const raw =
      draft.discountType === 'percentage' ? (subtotal * discountValue) / 100 : discountValue;
    extraDiscount = round2(Math.min(raw, subtotal));
  }

  const override = parseAmount(draft.deliveryOverride);
  const zone = zoneForDistrict(draft.deliveryDistrict, draft.deliveryCity, zones);
  const delivery =
    override !== null && override >= 0 ? override : zone ? Number(zone.charge) : null;

  return {
    units,
    subtotal,
    productDiscount: round2(productDiscount),
    extraDiscount,
    delivery,
    total: round2(Math.max(0, subtotal - extraDiscount + (delivery ?? 0))),
    giftUnits,
    giftWorth: round2(giftWorth),
    giftTotal: round2(giftTotal),
  };
}

export type ManualOrderFieldErrors = Partial<Record<keyof AdminManualOrderInput, string>>;

export type BuildManualOrderResult =
  { ok: true; payload: AdminManualOrderInput } | { ok: false; errors: ManualOrderFieldErrors };

/** Validates the draft with the shared schema and returns the request body or field errors. */
export function buildManualOrderPayload(
  draft: ManualOrderDraft,
  zones: readonly ManualOrderZone[],
): BuildManualOrderResult {
  const errors: ManualOrderFieldErrors = {};
  const zone = zoneForDistrict(draft.deliveryDistrict, draft.deliveryCity, zones);

  const discountValue = parseAmount(draft.discountValue);
  const override = parseAmount(draft.deliveryOverride);
  if (draft.discountType !== 'none' && (discountValue === null || discountValue <= 0)) {
    errors.discount = 'Enter a discount above 0, or choose no discount';
  }
  if (draft.deliveryOverride.trim() && (override === null || override < 0)) {
    errors.deliveryChargeOverride = 'Enter 0 or more, or leave empty to use the zone charge';
  }

  let orderDate: string | null = null;
  const parsedDate = new Date(draft.orderDate);
  if (!draft.orderDate.trim()) errors.orderDate = 'Pick the order date and time';
  else if (Number.isNaN(parsedDate.getTime())) errors.orderDate = 'Enter a valid date and time';
  else orderDate = parsedDate.toISOString();

  const raw = {
    customerName: draft.customerName,
    customerPhone: draft.customerPhone,
    customerEmail: draft.customerEmail,
    deliveryAddress: draft.deliveryAddress,
    deliveryDistrict: draft.deliveryDistrict,
    deliveryCity: draft.deliveryCity,
    deliveryZoneId: zone?.id ?? '',
    items: draft.items.map(giftAwareItem),
    source: draft.source,
    initialStatus: draft.initialStatus,
    discount:
      draft.discountType === 'none' || discountValue === null
        ? null
        : { type: draft.discountType, value: discountValue },
    deliveryChargeOverride: override,
    note: draft.note,
    blocklistOverrideReason: draft.blocklistOverrideReason,
    orderDate,
  };

  const parsed = AdminManualOrderSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '') as keyof AdminManualOrderInput;
      if (key && !errors[key]) errors[key] = issue.message;
    }
  }
  if (draft.deliveryDistrict && !zone) {
    errors.deliveryZoneId = 'No active delivery zone for this district. Check Settings.';
  } else if (errors.deliveryZoneId && !draft.deliveryDistrict) {
    delete errors.deliveryZoneId; // the district error already says it
  }

  const badGift = draft.items.find((line) => line.isGift && giftUnitPrice(line) === null);
  if (badGift && !errors.items) errors.items = giftPriceError(badGift);
  const overStock = draft.items.find((line) => line.quantity > lineMaxQuantity(draft.items, line));
  if (overStock && !errors.items) {
    const { variant } = overStock;
    const shared = draft.items.some(
      (l) => l !== overStock && l.variant.variantId === variant.variantId,
    );
    errors.items = `${variant.productName} (${variant.variantLabel}): only ${variant.stock} in stock${shared ? ' (paid and gift together)' : ''}`;
  }

  if (Object.keys(errors).length > 0 || !parsed.success) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    payload: {
      ...parsed.data,
      discount: parsed.data.discount,
      deliveryChargeOverride: parsed.data.deliveryChargeOverride,
    },
  };
}

// ---------------------------------------------------------------------------
// Past-customer search (phone and name fields)
// ---------------------------------------------------------------------------

/**
 * Text to search past customers with, or null: the phone field searches from 4 digits until the
 * number is complete (then the full lookup takes over); the name field from 2 characters.
 */
export function customerSearchText(field: 'phone' | 'name', value: string): string | null {
  const text = value.trim();
  if (field === 'name') return text.length >= 2 ? text : null;
  const digits = text.replace(/\D/g, '');
  if (digits.length < 4) return null;
  if (BangladeshPhoneRegex.test(toLocalBdPhone(text))) return null;
  return text;
}

/**
 * Search text for the "Find existing customer" picker: '' lists the most recent customers;
 * 4+ digits = part of a phone; 2+ other characters = name; anything shorter waits (null).
 */
export function customerPickerQuery(value: string): string | null {
  const text = value.trim();
  if (!text) return '';
  if (/^\+?[\d\s-]+$/.test(text)) return text.replace(/\D/g, '').length >= 4 ? text : null;
  return text.length >= 2 ? text : null;
}

const KNOWN_DISTRICTS: ReadonlySet<string> = new Set(BANGLADESH_DISTRICTS);

/** Draft fields filled from a picked past customer; empty values keep what was typed. */
export function customerSuggestionPatch(
  suggestion: AdminCustomerSuggestion,
  draft: ManualOrderDraft,
): Partial<ManualOrderDraft> {
  const patch: Partial<ManualOrderDraft> = {
    customerPhone: suggestion.phone,
    customerName: suggestion.name,
    customerEmail: suggestion.email ?? draft.customerEmail,
    deliveryAddress: suggestion.address ?? draft.deliveryAddress,
  };
  // The district decides the delivery zone, so only a known one is copied (with its area).
  if (suggestion.district && KNOWN_DISTRICTS.has(suggestion.district)) {
    patch.deliveryDistrict = suggestion.district;
    patch.deliveryCity = suggestion.city ?? '';
  }
  return patch;
}

/** Delivery fields from one of the customer's saved addresses (district only if known). */
export function savedAddressPatch(
  saved: AdminCustomerSuggestion['addresses'][number],
): Partial<ManualOrderDraft> {
  const patch: Partial<ManualOrderDraft> = { deliveryAddress: saved.address };
  if (saved.district && KNOWN_DISTRICTS.has(saved.district)) {
    patch.deliveryDistrict = saved.district;
    patch.deliveryCity = saved.city ?? '';
  }
  return patch;
}

/** Request line: gifts carry their special price when one is set. */
export function giftAwareItem(line: ManualOrderLine): {
  variantId: string;
  quantity: number;
  isGift: boolean;
  giftPrice?: number;
} {
  const item = {
    variantId: line.variant.variantId,
    quantity: line.quantity,
    isGift: line.isGift ?? false,
  };
  const price = line.isGift && line.giftPrice !== undefined ? giftUnitPrice(line) : null;
  return price === null ? item : { ...item, giftPrice: price };
}

export function giftPriceError(line: ManualOrderLine): string {
  const { variant } = line;
  return `Gift price for ${variant.productName} (${variant.variantLabel}): enter 0 to ${formatBdt(variant.originalUnitPrice)}, or choose Free`;
}
