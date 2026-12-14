import { describe, expect, it } from 'vitest';
import type { AdminBanner } from '@ruvlora/shared';
import {
  applyBannerOrder,
  bannerFormToInput,
  bannerToForm,
  bannersForLocation,
  emptyBannerForm,
} from '@/lib/admin-banners-client';

const banner = (overrides: Partial<AdminBanner> = {}): AdminBanner => ({
  id: '123e4567-e89b-12d3-a456-426614174001',
  title: 'Winter',
  subtitle: null,
  linkUrl: '/shop',
  buttonText: 'Shop Now',
  desktopImageUrl: 'https://media.example.com/a.webp',
  mobileImageUrl: null,
  displayLocation: 'hero',
  sortOrder: 0,
  isActive: true,
  validFrom: null,
  validUntil: null,
  status: 'live',
  ...overrides,
});

describe('banner ordering', () => {
  const a = banner({ id: 'a', sortOrder: 1 });
  const b = banner({ id: 'b', sortOrder: 0 });
  const p = banner({ id: 'p', displayLocation: 'promotion', sortOrder: 0 });

  it('lists one location in sortOrder', () => {
    expect(bannersForLocation([a, p, b], 'hero').map((x) => x.id)).toEqual(['b', 'a']);
  });

  it('renumbers only the reordered location', () => {
    const next = applyBannerOrder([a, p, b], 'hero', [a, b]);
    expect(bannersForLocation(next, 'hero').map((x) => [x.id, x.sortOrder])).toEqual([
      ['a', 0],
      ['b', 1],
    ]);
    expect(next.find((x) => x.id === 'p')).toEqual(p);
  });
});

describe('bannerFormToInput', () => {
  it('requires a title and a desktop image', () => {
    const result = bannerFormToInput(emptyBannerForm());
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.title).toBeTruthy();
      expect(result.errors.desktopImageUrl).toBeTruthy();
    }
  });

  it('rejects a javascript: link', () => {
    const result = bannerFormToInput({
      ...bannerToForm(banner()),
      linkUrl: 'javascript:alert(1)',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.linkUrl).toBeTruthy();
  });

  it('turns blanks into null and dates into Dhaka day bounds', () => {
    const result = bannerFormToInput({
      ...bannerToForm(banner()),
      buttonText: '  ',
      linkUrl: '',
      validFrom: '2026-12-10',
      validUntil: '2026-12-20',
    });
    expect(result).toEqual({
      ok: true,
      input: expect.objectContaining({
        buttonText: null,
        linkUrl: null,
        mobileImageUrl: null,
        validFrom: '2026-12-10T00:00:00+06:00',
        validUntil: '2026-12-20T23:59:59+06:00',
      }),
    });
  });

  it('round-trips an existing banner', () => {
    const result = bannerFormToInput(bannerToForm(banner()));
    expect(result.ok).toBe(true);
  });
});
