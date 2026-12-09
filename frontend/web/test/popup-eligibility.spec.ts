import { describe, expect, it } from 'vitest';
import {
  type Popup,
  type PopupStores,
  markPopupShown,
  pickPopup,
  popupPageFor,
  popupTrigger,
  recordPopupDismissed,
} from '@/lib/popup-eligibility';

const NOW = new Date('2026-12-09T10:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function popup(overrides: Partial<Popup> = {}): Popup {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Winter sale',
    desktopImageUrl: 'https://media.example.com/a.webp',
    mobileImageUrl: null,
    headline: 'Winter sale',
    text: null,
    ctaLabel: 'Shop now',
    ctaLink: '/shop',
    couponCode: null,
    pages: ['all'],
    trigger: { type: 'delay', seconds: 8 },
    frequency: { type: 'session' },
    startsAt: null,
    endsAt: null,
    isActive: true,
    ...overrides,
  };
}

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
}

function stores(): PopupStores {
  return { local: memoryStorage(), session: memoryStorage() };
}

describe('popupPageFor', () => {
  it('maps storefront paths to popup pages', () => {
    expect(popupPageFor('/')).toBe('home');
    expect(popupPageFor('/shop')).toBe('shop');
    expect(popupPageFor('/product/oud-noir')).toBe('product');
    expect(popupPageFor('/privacy-policy')).toBe('other');
  });

  it('never allows cart, checkout, order-success, login or account pages', () => {
    for (const path of [
      '/cart',
      '/checkout',
      '/order-success/RV-1001',
      '/login',
      '/register',
      '/account',
      '/profile',
      '/forgot-password',
      '/reset-password',
      '/verify-email',
    ]) {
      expect(popupPageFor(path)).toBeNull();
    }
  });
});

describe('pickPopup', () => {
  it('returns the first eligible popup in priority order', () => {
    const second = popup({ id: '00000000-0000-4000-8000-000000000002', pages: ['home'] });
    const first = popup({ pages: ['shop'] });
    expect(pickPopup([first, second], '/', NOW, stores())?.id).toBe(second.id);
  });

  it('matches "all" on every allowed page but not on blocked ones', () => {
    expect(pickPopup([popup()], '/privacy-policy', NOW, stores())).not.toBeNull();
    expect(pickPopup([popup()], '/checkout', NOW, stores())).toBeNull();
  });

  it('skips inactive popups and ones outside their schedule', () => {
    const s = stores();
    expect(pickPopup([popup({ isActive: false })], '/', NOW, s)).toBeNull();
    expect(pickPopup([popup({ startsAt: '2026-12-10T00:00:00Z' })], '/', NOW, s)).toBeNull();
    expect(pickPopup([popup({ endsAt: '2026-12-09T09:59:59Z' })], '/', NOW, s)).toBeNull();
    expect(
      pickPopup(
        [popup({ startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-31T00:00:00Z' })],
        '/',
        NOW,
        s,
      ),
    ).not.toBeNull();
  });

  it('shows at most one popup per visit', () => {
    const s = stores();
    markPopupShown(s);
    expect(pickPopup([popup()], '/', NOW, s)).toBeNull();
  });

  it('caps a days popup for N days after it is dismissed', () => {
    const s = stores();
    const p = popup({ frequency: { type: 'days', days: 3 } });
    recordPopupDismissed(p, s, NOW);
    s.session.clear(); // a new visit
    expect(pickPopup([p], '/', new Date(NOW.getTime() + 2 * DAY), s)).toBeNull();
    expect(pickPopup([p], '/', new Date(NOW.getTime() + 3 * DAY), s)).not.toBeNull();
  });

  it('shows a session popup again on the next visit', () => {
    const s = stores();
    const p = popup();
    markPopupShown(s);
    recordPopupDismissed(p, s, NOW);
    s.session.clear();
    expect(pickPopup([p], '/', NOW, s)).not.toBeNull();
  });

  it('treats unreadable storage as "nothing recorded"', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    const s = { local: broken, session: broken };
    expect(() => recordPopupDismissed(popup(), s, NOW)).not.toThrow();
    expect(pickPopup([popup()], '/', NOW, s)).not.toBeNull();
  });
});

describe('popupTrigger', () => {
  it('uses the configured delay or scroll', () => {
    expect(popupTrigger(popup(), true)).toEqual({ type: 'delay', ms: 8000 });
    expect(popupTrigger(popup({ trigger: { type: 'scroll' } }), false)).toEqual({
      type: 'scroll',
    });
  });

  it('falls back to an 8 s delay for exit intent on touch screens', () => {
    const p = popup({ trigger: { type: 'exit_intent' } });
    expect(popupTrigger(p, true)).toEqual({ type: 'exit_intent' });
    expect(popupTrigger(p, false)).toEqual({ type: 'delay', ms: 8000 });
  });
});
