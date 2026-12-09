import type { PopupsSettings } from '@ruvlora/shared';

export type Popup = PopupsSettings['items'][number];
export type PopupPage = 'home' | 'shop' | 'product' | 'other';
export interface PopupStores {
  local: Storage;
  session: Storage;
}
export type PopupTrigger =
  { type: 'delay'; ms: number } | { type: 'scroll' } | { type: 'exit_intent' };

/** Buying and account flows: a popup there costs sales or gets in the way. */
const BLOCKED_SEGMENTS = new Set([
  'cart',
  'checkout',
  'order-success',
  'login',
  'register',
  'account',
  'profile',
  'forgot-password',
  'reset-password',
  'verify-email',
]);

const VISIT_KEY = 'ruvlora-popup-shown';
const capKey = (id: string): string => `ruvlora-popup-cap:${id}`;
const EXIT_INTENT_FALLBACK_MS = 8000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Which popup page a path is, or `null` where popups must never show. */
export function popupPageFor(pathname: string): PopupPage | null {
  const segment = pathname.split('/')[1] ?? '';
  if (BLOCKED_SEGMENTS.has(segment)) return null;
  if (segment === '') return 'home';
  if (segment === 'shop' || segment === 'product') return segment;
  return 'other';
}

// Storage throws in some private modes; treat that as "nothing recorded".
function read(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function write(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Nothing to do: without storage the cap simply resets.
  }
}

function isLive(popup: Popup, now: Date): boolean {
  if (!popup.isActive) return false;
  if (popup.startsAt && new Date(popup.startsAt) > now) return false;
  if (popup.endsAt && new Date(popup.endsAt) <= now) return false;
  return true;
}

function isCapped(popup: Popup, stores: PopupStores, now: Date): boolean {
  if (popup.frequency.type !== 'days') return false; // per-visit cap is the visit flag
  const dismissedAt = Number(read(stores.local, capKey(popup.id)));
  return dismissedAt > 0 && now.getTime() - dismissedAt < popup.frequency.days * DAY_MS;
}

/** The popup to show on this page now, in admin priority order; at most one per visit. */
export function pickPopup(
  popups: readonly Popup[],
  pathname: string,
  now: Date,
  stores: PopupStores,
): Popup | null {
  const page = popupPageFor(pathname);
  if (!page || read(stores.session, VISIT_KEY)) return null;
  return (
    popups.find(
      (p) =>
        (p.pages.includes('all') || (page !== 'other' && p.pages.includes(page))) &&
        isLive(p, now) &&
        !isCapped(p, stores, now),
    ) ?? null
  );
}

export function markPopupShown(stores: PopupStores): void {
  write(stores.session, VISIT_KEY, '1');
}

/** Close or CTA tap: starts the days cap (only a timestamp, no personal data). */
export function recordPopupDismissed(popup: Popup, stores: PopupStores, now: Date): void {
  if (popup.frequency.type === 'days') write(stores.local, capKey(popup.id), String(now.getTime()));
}

/** Phones have no exit signal, so exit intent becomes an 8 s delay there. */
export function popupTrigger(popup: Popup, canHover: boolean): PopupTrigger {
  const { trigger } = popup;
  if (trigger.type === 'delay') return { type: 'delay', ms: trigger.seconds * 1000 };
  if (trigger.type === 'exit_intent' && !canHover)
    return { type: 'delay', ms: EXIT_INTENT_FALLBACK_MS };
  return trigger;
}
