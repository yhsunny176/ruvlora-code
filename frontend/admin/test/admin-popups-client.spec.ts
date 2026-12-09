import { describe, expect, it } from 'vitest';
import { PopupsSettingsSchema } from '@ruvlora/shared';
import { ApiError } from '@/lib/query-client';
import {
  duplicatePopup,
  emptyPopupForm,
  popupFormToPopup,
  popupServerErrors,
  popupStatus,
  popupToForm,
  togglePopupPage,
  upsertPopup,
  type Popup,
  type PopupFormValues,
} from '@/lib/admin-popups-client';

const ID = '66666666-6666-4666-8666-666666666666';
const form = (patch: Partial<PopupFormValues> = {}): PopupFormValues => ({
  ...emptyPopupForm(),
  name: 'Eid sale',
  imageUrl: 'https://media.example.com/d.webp',
  ...patch,
});
const popup = (patch: Partial<Popup> = {}): Popup => {
  const result = popupFormToPopup(form(), ID);
  if (!result.ok) throw new Error('fixture invalid');
  return { ...result.popup, ...patch };
};

describe('admin popups client', () => {
  it('defaults to all pages, 8 s delay and once per 7 days', () => {
    const result = popupFormToPopup(form(), ID);
    expect(result).toEqual({
      ok: true,
      popup: expect.objectContaining({
        pages: ['all'],
        trigger: { type: 'delay', seconds: 8 },
        frequency: { type: 'days', days: 7 },
        ctaLabel: null,
        aspectRatio: '1:1',
        startsAt: null,
      }),
    });
  });

  it('round-trips through the form with Dhaka dates', () => {
    const p = popup({
      startsAt: '2026-12-10T00:00:00+06:00',
      endsAt: '2026-12-20T23:59:59+06:00',
      trigger: { type: 'exit_intent' },
      frequency: { type: 'session' },
      aspectRatio: '4:5',
    });
    const f = popupToForm(p);
    expect(f.aspectRatio).toBe('4:5');
    expect(f.startsAt).toBe('2026-12-10');
    expect(f.endsAt).toBe('2026-12-20');
    expect(popupFormToPopup(f, ID)).toEqual({ ok: true, popup: p });
  });

  it('rejects an unsafe link, end before start and bad numbers with field errors', () => {
    const result = popupFormToPopup(
      form({
        ctaLabel: 'Shop',
        ctaLink: 'javascript:alert(1)',
        startsAt: '2026-12-20',
        endsAt: '2026-12-10',
        triggerSeconds: '0',
        pages: [],
      }),
      ID,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(
      ['ctaLink', 'endsAt', 'pages', 'triggerSeconds'].sort(),
    );
  });

  it('needs a link for button text, allows a link alone, and needs an image', () => {
    const r1 = popupFormToPopup(form({ ctaLabel: 'Shop now' }), ID);
    expect(r1.ok ? null : r1.errors).toEqual({ ctaLink: 'Add a link for the button' });
    expect(popupFormToPopup(form({ ctaLink: '/shop' }), ID).ok).toBe(true);
    const r2 = popupFormToPopup(form({ imageUrl: '' }), ID);
    expect(r2.ok ? null : r2.errors.imageUrl).toBe('Choose an image');
  });

  it('reads a popup saved before ratios existed as square', () => {
    const { aspectRatio: _, ...saved } = popup();
    const parsed = PopupsSettingsSchema.parse({ items: [saved] });
    expect(parsed.items[0]?.aspectRatio).toBe('1:1');
  });

  it('computes status like banners', () => {
    const now = new Date('2026-12-15T12:00:00Z');
    expect(popupStatus(popup(), now)).toBe('live');
    expect(popupStatus(popup({ isActive: false }), now)).toBe('inactive');
    expect(popupStatus(popup({ startsAt: '2026-12-20T00:00:00+06:00' }), now)).toBe('scheduled');
    expect(popupStatus(popup({ endsAt: '2026-12-10T23:59:59+06:00' }), now)).toBe('expired');
  });

  it('duplicates right after the original, switched off', () => {
    const a = popup();
    const b = popup({ id: '77777777-7777-4777-8777-777777777777', name: 'B' });
    const next = duplicatePopup([a, b], a.id, 'new');
    expect(next.map((p) => p.id)).toEqual([a.id, 'new', b.id]);
    expect(next[1]).toMatchObject({ name: 'Copy of Eid sale', isActive: false });
  });

  it('upserts by id and appends new popups last', () => {
    const a = popup();
    expect(upsertPopup([a], { ...a, name: 'X' })).toEqual([{ ...a, name: 'X' }]);
    expect(upsertPopup([a], { ...a, id: 'n' }).map((p) => p.id)).toEqual([a.id, 'n']);
  });

  it('keeps "all pages" exclusive', () => {
    expect(togglePopupPage(['home', 'shop'], 'all')).toEqual(['all']);
    expect(togglePopupPage(['all'], 'home')).toEqual(['home']);
    expect(togglePopupPage(['home', 'shop'], 'home')).toEqual(['shop']);
  });

  it('maps API field errors for one popup', () => {
    const error = new ApiError(400, 'Invalid popups settings', {
      details: {
        errors: [
          { field: 'items.1.ctaLink', message: 'Use a site path or https link' },
          { field: 'items.0.name', message: 'other row' },
        ],
      },
    });
    expect(popupServerErrors(error, 1)).toEqual({ ctaLink: 'Use a site path or https link' });
    expect(popupServerErrors(new Error('x'), 1)).toEqual({});
  });
});
