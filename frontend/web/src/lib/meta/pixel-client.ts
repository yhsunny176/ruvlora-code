import { metaEventIdPrefix, type MetaBrowserEventName, type MetaCustomData } from '@ruvlora/shared';

type Fbq = ((...args: unknown[]) => void) & {
  queue?: unknown[];
  loaded?: boolean;
  callMethod?: (...args: unknown[]) => void;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

export const metaPixelId = (): string =>
  process.env.NEXT_PUBLIC_META_TRACKING_ENABLED === 'true'
    ? (process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() ?? '')
    : '';

// shortcut: no consent banner yet (owner decision 2026-12-14); return the banner state here once one exists.
export const hasTrackingConsent = (): boolean => true;

/** Meta wants value as a number > 0; 0 or NaN means a pricing bug, so such events are dropped. */
export const isMetaValue = (value: number): boolean => Number.isFinite(value) && value > 0;

export const newMetaEventId = (name: MetaBrowserEventName): string =>
  `${metaEventIdPrefix(name)}_${crypto.randomUUID()}`;

/**
 * Meta's base snippet, minus its automatic PageView: installs the fbq queue, loads
 * fbevents.js once and runs init. Safe to call repeatedly.
 */
export function loadMetaPixel(pixelId: string): void {
  if (typeof window === 'undefined' || window.fbq) return;
  // fbevents.js drains `queue`, then sets `callMethod` for every later call.
  const fbq: Fbq = (...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue?.push(args);
  };
  fbq.queue = [];
  fbq.loaded = true;
  // We send PageView per route ourselves (with an event_id). Stop fbevents' own
  // history-change PageView (no event_id, so no dedupe) and let ours through.
  Object.assign(fbq, {
    push: fbq,
    version: '2.0',
    disablePushState: true,
    allowDuplicatePageViews: true,
  });
  window.fbq = fbq;
  window._fbq = fbq;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
  // No automatic button-click/microdata events: they carry no event_id and duplicate ours.
  fbq('set', 'autoConfig', false, pixelId);
  fbq('init', pixelId);
}

/**
 * Sends one event to the Pixel and to /api/meta/capi with the same event_id, so Meta
 * dedupes them. Never throws. Returns the event_id, or null when tracking is off.
 */
export function trackMetaEvent(
  name: MetaBrowserEventName,
  customData?: MetaCustomData,
): string | null {
  const pixelId = metaPixelId();
  if (!pixelId || !hasTrackingConsent() || typeof window === 'undefined') return null;
  if (customData?.value !== undefined && !isMetaValue(customData.value)) return null;
  const eventId = newMetaEventId(name);
  try {
    loadMetaPixel(pixelId);
    window.fbq?.('track', name, customData ?? {}, { eventID: eventId });
  } catch {
    // Pixel failure must not break the page.
  }
  try {
    void fetch('/api/meta/capi', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event_name: name,
        event_id: eventId,
        event_source_url: window.location.href,
        ...(customData ? { custom_data: customData } : {}),
      }),
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => {});
  } catch {
    // Same: CAPI is best effort.
  }
  return eventId;
}
