import {
  CodCheckoutResponseSchema,
  CouponPreviewResponseSchema,
  CreateOrderDtoSchema,
  InvoiceDataSchema,
  OrderTrackingSchema,
  type OrderTracking,
  type InvoiceData,
  zoneKindForDistrict,
  zoneKindForZoneName,
} from '@ruvlora/shared';
import { isAuthApiConfigured, resolveAuthApiUrl, type ApiFieldIssue } from '@/lib/auth-client';
import { isValidBangladeshPhone, normalizeBangladeshPhone } from '@/lib/bangladesh-locations';
import type { CartItem } from '@/stores/cart-store';

export type DeliveryZoneSlug = 'inside-dhaka' | 'sub-dhaka' | 'outside-dhaka';

/**
 * The delivery zone follows the address: Dhaka city is Inside Dhaka; Savar, Keraniganj,
 * Dhamrai, Dohar, Nawabganj, Gazipur and Narayanganj are Sub Dhaka; every other district is
 * Outside Dhaka. No district yet means no zone (and no delivery charge).
 */
export function zoneSlugForDistrict(district: string, area = ''): DeliveryZoneSlug | null {
  // Same rule the API enforces when the order is created.
  return zoneKindForDistrict(district, area);
}

export interface CheckoutDeliveryZone {
  readonly id: string;
  readonly slug: DeliveryZoneSlug;
  readonly name: 'Inside Dhaka' | 'Sub Dhaka' | 'Outside Dhaka';
  readonly charge: number;
  readonly estimatedDeliveryDays: string;
  readonly coverageNote: string;
}

export interface CheckoutOrderSubmission {
  readonly customerName: string;
  readonly customerPhone: string;
  readonly customerEmail?: string | undefined;
  readonly deliveryDistrict: string;
  readonly deliveryCity: string;
  readonly deliveryAddress: string;
  readonly deliveryZone: CheckoutDeliveryZone;
  readonly couponCode?: string | undefined;
  readonly orderNotes?: string | undefined;
  readonly items: readonly CartItem[];
  readonly turnstileToken?: string | undefined;
}

export type CheckoutFieldKey =
  | 'customerName'
  | 'customerPhone'
  | 'customerEmail'
  | 'deliveryDistrict'
  | 'deliveryCity'
  | 'deliveryAddress'
  | 'orderNotes'
  | 'turnstile';

export type CheckoutFieldErrors = Partial<Record<CheckoutFieldKey, string>>;

export interface CheckoutFormValues {
  readonly customerName: string;
  readonly customerPhone: string;
  readonly customerEmail: string;
  readonly deliveryDistrict: string;
  readonly deliveryThana: string;
  readonly deliveryAddress: string;
  readonly orderNotes: string;
}

const CHECKOUT_FIELD_KEYS: ReadonlySet<string> = new Set<CheckoutFieldKey>([
  'customerName',
  'customerPhone',
  'customerEmail',
  'deliveryDistrict',
  'deliveryCity',
  'deliveryAddress',
  'orderNotes',
  'turnstile',
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The API gets one address line: the street address, thana and district joined. */
function combineDeliveryAddress(address: string, thana: string, district: string): string {
  return `${address.trim()}, ${thana.trim()}, ${district}`;
}

/** Client-side checks with the same limits as `CreateOrderDtoSchema` (F-29). */
export function validateCheckoutForm(values: CheckoutFormValues): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};
  const name = values.customerName.trim();
  const email = values.customerEmail.trim();
  const thana = values.deliveryThana.trim();
  const address = values.deliveryAddress.trim();

  if (name.length < 2) {
    errors.customerName = 'Please enter your full name (at least 2 characters).';
  } else if (name.length > 150) {
    errors.customerName = 'Name cannot exceed 150 characters.';
  }
  if (!isValidBangladeshPhone(values.customerPhone)) {
    errors.customerPhone = 'Enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX).';
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    errors.customerEmail = 'Enter a valid email address or leave this field blank.';
  }
  if (!values.deliveryDistrict.trim()) {
    errors.deliveryDistrict = 'Select your delivery district.';
  }
  if (!thana) {
    errors.deliveryCity = 'Select your Thana or Upazila.';
  }
  if (address.length < 5) {
    errors.deliveryAddress = 'Enter your detailed street address (road, house number, and flat).';
  } else if (combineDeliveryAddress(address, thana, values.deliveryDistrict).length > 500) {
    errors.deliveryAddress = 'Street address is too long. Please shorten it.';
  }
  if (values.orderNotes.trim().length > 500) {
    errors.orderNotes = 'Delivery instructions cannot exceed 500 characters.';
  }
  return errors;
}

/** API field issues the checkout form can show next to an input; the rest only toast. */
export function checkoutFieldErrorsFromApi(
  issues: readonly ApiFieldIssue[] | undefined,
): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};
  for (const issue of issues ?? []) {
    if (CHECKOUT_FIELD_KEYS.has(issue.field)) {
      errors[issue.field as CheckoutFieldKey] = issue.message;
    }
  }
  return errors;
}

export interface CheckoutOrderReceiptItem {
  readonly id: string;
  /** Meta content id; missing on receipts saved before Purchase tracking. */
  readonly variantId?: string | undefined;
  readonly name: string;
  readonly brand: string;
  readonly concentration: string;
  readonly sizeMl: number;
  readonly quantity: number;
  readonly unitPriceBdt: number;
  readonly lineTotalBdt: number;
  readonly imageSrc: string;
}

export interface CheckoutOrderReceipt {
  readonly orderNumber: string;
  readonly status: string;
  readonly createdAt: string;
  readonly isPreviewMode: boolean;
  readonly currency: 'BDT';
  readonly paymentMethod: 'COD';
  readonly customerName: string;
  readonly customerPhone: string;
  readonly customerEmail?: string | undefined;
  readonly deliveryDistrict: string;
  readonly deliveryCity: string;
  readonly deliveryAddress: string;
  readonly deliveryZoneName: string;
  readonly estimatedDeliveryDays: string;
  readonly couponCode?: string | undefined;
  readonly orderNotes?: string | undefined;
  readonly items: readonly CheckoutOrderReceiptItem[];
  /** The admin's invoice data for this order (null in preview mode or if the API sent none). */
  readonly invoice: InvoiceData | null;
  /** Key for live status lookups (null in preview mode or for receipts saved before tracking). */
  readonly trackingToken?: string | null | undefined;
  readonly breakdown: {
    readonly itemCount: number;
    readonly subtotal: number;
    readonly discount: number;
    readonly deliveryCharge: number;
    readonly total: number;
  };
  readonly message: string;
}

export class CheckoutApiError extends Error {
  readonly statusCode: number;
  readonly errors?: readonly ApiFieldIssue[] | undefined;
  /** Set when the order stopped because the live delivery zones differ from what was shown. */
  readonly liveZones?: readonly CheckoutDeliveryZone[] | undefined;

  constructor(params: {
    statusCode: number;
    message: string;
    errors?: readonly ApiFieldIssue[] | undefined;
    liveZones?: readonly CheckoutDeliveryZone[] | undefined;
  }) {
    super(params.message);
    this.name = 'CheckoutApiError';
    this.statusCode = params.statusCode;
    this.errors = params.errors;
    this.liveZones = params.liveZones;
  }
}

export const FALLBACK_CHECKOUT_ZONES: readonly CheckoutDeliveryZone[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'inside-dhaka',
    name: 'Inside Dhaka',
    charge: 70,
    estimatedDeliveryDays: '1–2 Days',
    coverageNote: 'Dhaka City',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    slug: 'sub-dhaka',
    name: 'Sub Dhaka',
    charge: 100,
    estimatedDeliveryDays: '1–2 Days',
    coverageNote: 'Savar, Keraniganj, Dhamrai, Dohar, Nawabganj, Gazipur, Narayanganj',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'outside-dhaka',
    name: 'Outside Dhaka',
    charge: 120,
    estimatedDeliveryDays: '3–5 Days',
    coverageNote: 'All Other Districts',
  },
] as const;

/** True for the built-in zones the form shows before the API's zones have loaded. */
export function isPlaceholderZone(zone: CheckoutDeliveryZone): boolean {
  return FALLBACK_CHECKOUT_ZONES.some((fallback) => fallback.id === zone.id);
}

/**
 * The form starts with placeholder zones whose ids the API does not know. Before an order
 * is sent, swap a placeholder for the live zone; never post a placeholder id, and stop
 * if the live charge differs from the one the customer just confirmed.
 */
async function resolveLiveDeliveryZone(zone: CheckoutDeliveryZone): Promise<CheckoutDeliveryZone> {
  if (!isPlaceholderZone(zone)) {
    return zone;
  }

  const liveZones = await fetchCheckoutDeliveryZones();
  const liveZone = liveZones.find((candidate) => candidate.slug === zone.slug);
  if (!liveZone || isPlaceholderZone(liveZone)) {
    throw new CheckoutApiError({
      statusCode: 503,
      message:
        'We could not load the delivery charges just now. Please wait a moment and try again.',
    });
  }

  if (liveZone.charge !== zone.charge) {
    throw new CheckoutApiError({
      statusCode: 409,
      message: `The delivery charge for ${liveZone.name} is ৳${liveZone.charge.toLocaleString('en-US')}. Please check your total and confirm again.`,
      liveZones,
    });
  }

  return liveZone;
}

interface ApiDeliveryZoneRecord {
  id: string;
  name: string;
  charge: string | number;
  estimatedDeliveryDays?: string | null;
  coverageAreas?: string | null;
  isActive?: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER_RECEIPT_STORAGE_PREFIX = 'ruvlora-order-receipt:';

function toPositiveNumber(value: string | number, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : fallback;
}

/**
 * Fetches active delivery zones from the API and maps them to strictly the three
 * checkout delivery cards (Inside Dhaka / Sub Dhaka / Outside Dhaka), with local fallback.
 */
export async function fetchCheckoutDeliveryZones(
  signal?: AbortSignal,
): Promise<readonly CheckoutDeliveryZone[]> {
  if (!isAuthApiConfigured()) {
    return FALLBACK_CHECKOUT_ZONES;
  }

  try {
    const response = await fetch(resolveAuthApiUrl('/settings/delivery-zones'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      ...(signal ? { signal } : {}),
    });

    if (!response.ok) {
      return FALLBACK_CHECKOUT_ZONES;
    }

    const data = (await response.json()) as unknown;
    const records: ApiDeliveryZoneRecord[] = Array.isArray(data)
      ? (data as ApiDeliveryZoneRecord[])
      : Array.isArray((data as { zones?: unknown }).zones)
        ? ((data as { zones: ApiDeliveryZoneRecord[] }).zones ?? [])
        : [];

    const activeRecords = records.filter((zone) => zone.isActive !== false);
    return FALLBACK_CHECKOUT_ZONES.map((fallback) => {
      const record = activeRecords.find((zone) => zoneKindForZoneName(zone.name) === fallback.slug);
      if (!record) return fallback;
      return {
        id: record.id,
        slug: fallback.slug,
        name: fallback.name,
        charge: toPositiveNumber(record.charge, fallback.charge),
        estimatedDeliveryDays:
          record.estimatedDeliveryDays?.trim() || fallback.estimatedDeliveryDays,
        coverageNote: record.coverageAreas?.trim() || fallback.coverageNote,
      };
    });
  } catch {
    return FALLBACK_CHECKOUT_ZONES;
  }
}

function buildReceiptItems(items: readonly CartItem[]): CheckoutOrderReceiptItem[] {
  return items.map((item) => ({
    id: item.id,
    variantId: item.variantId,
    name: item.name,
    brand: item.brand,
    concentration: item.concentration,
    sizeMl: item.sizeMl,
    quantity: item.quantity,
    unitPriceBdt: item.priceBdt,
    lineTotalBdt: item.priceBdt * item.quantity,
    imageSrc: item.imageSrc,
  }));
}

/**
 * Submits a Cash on Delivery order to `POST /api/v1/checkout/cod`. Every receipt comes from
 * a created order: no API, a stale item or a success response without an order number is an
 * error, never a made-up receipt (F-23, F-35).
 */
export async function submitCodCheckout(
  submission: CheckoutOrderSubmission,
): Promise<CheckoutOrderReceipt> {
  const normalizedPhone = normalizeBangladeshPhone(submission.customerPhone);
  const combinedAddress = combineDeliveryAddress(
    submission.deliveryAddress,
    submission.deliveryCity,
    submission.deliveryDistrict,
  );

  if (!isAuthApiConfigured()) {
    throw new CheckoutApiError({
      statusCode: 503,
      message: "Orders can't be placed right now. Please try again later.",
    });
  }

  const staleItems = submission.items.filter((item) => !UUID_REGEX.test(item.variantId));
  if (staleItems.length > 0) {
    throw new CheckoutApiError({
      statusCode: 409,
      message: `${staleItems.map((item) => item.name).join(', ')} can't be ordered from your bag as saved. Please remove it and re-add it from the shop.`,
    });
  }

  const deliveryZone = await resolveLiveDeliveryZone(submission.deliveryZone);

  const dtoPayload = {
    customerName: submission.customerName.trim(),
    customerPhone: normalizedPhone,
    customerEmail: submission.customerEmail?.trim() ? submission.customerEmail.trim() : null,
    deliveryAddress: combinedAddress,
    deliveryDistrict: submission.deliveryDistrict.trim(),
    deliveryCity: submission.deliveryCity.trim(),
    deliveryZoneId: deliveryZone.id,
    couponCode: submission.couponCode?.trim() ? submission.couponCode.trim().toUpperCase() : null,
    orderNotes: submission.orderNotes?.trim() ? submission.orderNotes.trim() : null,
    items: submission.items.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
    })),
    turnstileToken:
      submission.turnstileToken && submission.turnstileToken.length >= 10
        ? submission.turnstileToken
        : 'local-dev-turnstile-token',
  };

  const parsed = CreateOrderDtoSchema.safeParse(dtoPayload);
  if (!parsed.success) {
    throw new CheckoutApiError({
      statusCode: 400,
      message: parsed.error.issues[0]?.message || 'Please review your shipping details.',
      errors: parsed.error.issues.map((issue) => ({
        field: String(issue.path[0] ?? 'form'),
        message: issue.message,
      })),
    });
  }

  let response: Response;
  try {
    response = await fetch(resolveAuthApiUrl('/checkout/cod'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(parsed.data),
    });
  } catch {
    throw new CheckoutApiError({
      statusCode: 0,
      message:
        'Unable to reach the Ruvlora order service right now. Please check your connection and try again.',
    });
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const serverMessage =
      typeof payload['message'] === 'string'
        ? payload['message']
        : response.status === 429
          ? 'Too many order attempts in a short period. Please wait a few minutes and try again.'
          : 'Could not place your order. Please verify your details and try again.';

    throw new CheckoutApiError({
      statusCode: response.status,
      message: serverMessage,
      errors: Array.isArray(payload['errors']) ? (payload['errors'] as ApiFieldIssue[]) : undefined,
    });
  }

  const placed = CodCheckoutResponseSchema.safeParse(payload);
  if (!placed.success) {
    // The API said 2xx, so the order may exist: keep the bag and point the shopper to it.
    throw new CheckoutApiError({
      statusCode: 502,
      message:
        "Your order may have been placed, but we couldn't confirm it. Please check My Orders or call us before ordering again.",
    });
  }
  const breakdown = placed.data.breakdown ?? {};
  const receiptItems = buildReceiptItems(submission.items);
  const itemCount = receiptItems.reduce((sum, item) => sum + item.quantity, 0);
  const fallbackSubtotal = receiptItems.reduce((sum, item) => sum + item.lineTotalBdt, 0);

  return {
    orderNumber: placed.data.orderNumber,
    status: placed.data.status ?? 'pending',
    createdAt: new Date().toISOString(),
    isPreviewMode: false,
    currency: 'BDT',
    paymentMethod: 'COD',
    customerName: submission.customerName.trim(),
    customerPhone: normalizedPhone,
    customerEmail: submission.customerEmail?.trim() || undefined,
    deliveryDistrict: submission.deliveryDistrict,
    deliveryCity: submission.deliveryCity.trim(),
    deliveryAddress: submission.deliveryAddress.trim(),
    deliveryZoneName: deliveryZone.name,
    estimatedDeliveryDays: deliveryZone.estimatedDeliveryDays,
    couponCode: submission.couponCode?.trim().toUpperCase() || undefined,
    orderNotes: submission.orderNotes?.trim() || undefined,
    items: receiptItems,
    invoice: InvoiceDataSchema.safeParse(placed.data.invoice).data ?? null,
    trackingToken: placed.data.trackingToken ?? null,
    breakdown: {
      itemCount,
      subtotal: toPositiveNumber(breakdown['subtotal'] as number | string, fallbackSubtotal),
      discount: toPositiveNumber(breakdown['discount'] as number | string, 0),
      deliveryCharge: toPositiveNumber(
        breakdown['deliveryCharge'] as number | string,
        deliveryZone.charge,
      ),
      total: toPositiveNumber(
        breakdown['total'] as number | string,
        fallbackSubtotal + deliveryZone.charge,
      ),
    },
    message:
      typeof payload['message'] === 'string'
        ? payload['message']
        : 'Order placed successfully. Our customer support will contact you to verify details before dispatch.',
  };
}

export interface CheckoutCouponPreview {
  readonly code: string;
  readonly discount: number;
}

/**
 * What a coupon takes off the bag, checked by the API with live prices and the same rules
 * as order placement. Throws a `CheckoutApiError` with a shopper-facing reason otherwise.
 */
export async function previewCheckoutCoupon(
  rawCode: string,
  items: readonly CartItem[],
): Promise<CheckoutCouponPreview> {
  const code = rawCode.trim().toUpperCase();

  if (!isAuthApiConfigured()) {
    throw new CheckoutApiError({
      statusCode: 503,
      message: "Coupons can't be checked right now. Please try again later.",
    });
  }

  const staleItems = items.filter((item) => !UUID_REGEX.test(item.variantId));
  if (staleItems.length > 0) {
    throw new CheckoutApiError({
      statusCode: 409,
      message: `${staleItems.map((item) => item.name).join(', ')} can't be ordered from your bag as saved. Please remove it and re-add it from the shop.`,
    });
  }

  let response: Response;
  try {
    response = await fetch(resolveAuthApiUrl('/checkout/coupon-preview'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        code,
        items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      }),
    });
  } catch {
    throw new CheckoutApiError({
      statusCode: 0,
      message: 'Unable to check the coupon. Please check your connection and try again.',
    });
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const serverMessage =
      payload && typeof (payload as { message?: unknown }).message === 'string'
        ? (payload as { message: string }).message
        : null;
    throw new CheckoutApiError({
      statusCode: response.status,
      message:
        response.status === 429
          ? 'Too many coupon attempts. Please wait a few minutes and try again.'
          : (serverMessage ?? 'This coupon could not be applied.'),
    });
  }

  const parsed = CouponPreviewResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new CheckoutApiError({
      statusCode: 502,
      message: 'This coupon could not be checked. Please try again.',
    });
  }
  return { code: parsed.data.code, discount: parsed.data.discount };
}

export function saveOrderReceipt(receipt: CheckoutOrderReceipt): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.sessionStorage.setItem(
      `${ORDER_RECEIPT_STORAGE_PREFIX}${receipt.orderNumber}`,
      JSON.stringify(receipt),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadOrderReceipt(orderNumber: string): CheckoutOrderReceipt | null {
  if (typeof window === 'undefined' || !orderNumber) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(`${ORDER_RECEIPT_STORAGE_PREFIX}${orderNumber}`);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as CheckoutOrderReceipt;
  } catch {
    return null;
  }
}

/** Current status of an order, using the tracking key from its checkout response. */
export async function fetchOrderTracking(
  orderNumber: string,
  token: string,
  signal?: AbortSignal,
): Promise<OrderTracking> {
  const response = await fetch(resolveAuthApiUrl('/checkout/track'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ orderNumber, token }),
    cache: 'no-store',
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) {
    throw new Error(`Order status lookup failed (${response.status})`);
  }
  return OrderTrackingSchema.parse(await response.json());
}
