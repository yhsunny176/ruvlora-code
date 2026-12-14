import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { MetaBrowserEventSchema } from '@ruvlora/shared';
import { loadMetaPixel, trackMetaEvent } from '@/lib/meta/pixel-client';
import { withMetaClickCookie } from '@/proxy';

const fetchMock = vi.fn();
const appended: { src: string }[] = [];

function fakeBrowser() {
  const win: Record<string, unknown> = { location: { href: 'https://ruvlora.com/product/oud' } };
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    createElement: () => ({}),
    head: { appendChild: (el: { src: string }) => appended.push(el) },
  });
  vi.stubGlobal('fetch', fetchMock);
  return win as { fbq?: ((...a: unknown[]) => void) & { queue?: unknown[][] } };
}

describe('trackMetaEvent', () => {
  beforeEach(() => {
    appended.length = 0;
    fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'true');
    vi.stubEnv('NEXT_PUBLIC_META_PIXEL_ID', '1234567890');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends the Pixel and CAPI the same event_id, with a payload the route accepts', () => {
    const win = fakeBrowser();
    const custom = { currency: 'BDT' as const, value: 2500, content_type: 'product' as const };
    const eventId = trackMetaEvent('ViewContent', custom);

    expect(eventId).toMatch(/^vc_[0-9a-f-]{36}$/);
    expect(appended[0]?.src).toBe('https://connect.facebook.net/en_US/fbevents.js');
    expect(win.fbq?.queue).toEqual([
      ['set', 'autoConfig', false, '1234567890'],
      ['init', '1234567890'],
      ['track', 'ViewContent', custom, { eventID: eventId }],
    ]);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/meta/capi');
    const body = JSON.parse(String(init.body));
    expect(body.event_id).toBe(eventId);
    expect(MetaBrowserEventSchema.safeParse(body).success).toBe(true);
  });

  it('loads fbevents.js once and hands later calls to callMethod after it loads', () => {
    const win = fakeBrowser();
    loadMetaPixel('1');
    loadMetaPixel('1');
    expect(appended).toHaveLength(1);
    // Without these, fbevents adds its own event_id-less PageView on client navigation.
    expect(win.fbq).toHaveProperty('disablePushState', true);
    expect(win.fbq).toHaveProperty('allowDuplicatePageViews', true);
    const callMethod = vi.fn();
    Object.assign(win.fbq as object, { callMethod });
    trackMetaEvent('PageView');
    expect(callMethod).toHaveBeenCalledWith('track', 'PageView', {}, expect.anything());
  });

  it('does nothing when tracking is off or the pixel id is missing', () => {
    const win = fakeBrowser();
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'false');
    expect(trackMetaEvent('PageView')).toBeNull();
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'true');
    vi.stubEnv('NEXT_PUBLIC_META_PIXEL_ID', '');
    expect(trackMetaEvent('PageView')).toBeNull();
    expect(win.fbq).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('drops events whose value is not a positive number, on both Pixel and CAPI', () => {
    const win = fakeBrowser();
    for (const value of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(trackMetaEvent('AddToCart', { currency: 'BDT', value })).toBeNull();
    }
    expect(win.fbq).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      MetaBrowserEventSchema.safeParse({
        event_name: 'AddToCart',
        event_id: `atc_${crypto.randomUUID()}`,
        event_source_url: 'https://ruvlora.com/shop',
        custom_data: { currency: 'BDT', value: 0 },
      }).success,
    ).toBe(false);
  });

  it('never throws when fbq or fetch blow up', () => {
    const win = fakeBrowser();
    win.fbq = Object.assign(
      () => {
        throw new Error('pixel');
      },
      { queue: [] },
    );
    fetchMock.mockImplementation(() => {
      throw new Error('network');
    });
    expect(() => trackMetaEvent('AddToCart')).not.toThrow();
  });
});

describe('withMetaClickCookie', () => {
  const run = (url: string, cookie?: string, enabled = true) => {
    const req = new NextRequest(url, cookie ? { headers: { cookie } } : {});
    return withMetaClickCookie(req, NextResponse.next(), { enabled, nodeEnv: 'production' });
  };

  it('stores fbclid as a 90-day first-party _fbc cookie', () => {
    const before = Date.now();
    const set = run('https://ruvlora.com/shop?fbclid=IwAR_abc-123').cookies.get('_fbc');
    expect(set?.value).toMatch(/^fb\.1\.\d{13}\.IwAR_abc-123$/);
    expect(Number(set?.value.split('.')[2])).toBeGreaterThanOrEqual(before);
    expect(set).toMatchObject({ maxAge: 7776000, path: '/', sameSite: 'lax', secure: true });
    expect(set?.httpOnly).toBeFalsy();
  });

  it('keeps the original cookie for the same click, replaces it for a new one', () => {
    const old = '_fbc=fb.1.1700000000000.IwAR_abc';
    expect(run('https://ruvlora.com/?fbclid=IwAR_abc', old).cookies.get('_fbc')).toBeUndefined();
    expect(run('https://ruvlora.com/?fbclid=IwAR_new', old).cookies.get('_fbc')?.value).toMatch(
      /\.IwAR_new$/,
    );
  });

  it('ignores missing or malformed fbclid, and does nothing when tracking is off', () => {
    expect(run('https://ruvlora.com/').cookies.get('_fbc')).toBeUndefined();
    expect(run('https://ruvlora.com/?fbclid=a;b=c').cookies.get('_fbc')).toBeUndefined();
    expect(run('https://ruvlora.com/?fbclid=abc', undefined, false).cookies.get('_fbc')).toBe(
      undefined,
    );
  });
});
