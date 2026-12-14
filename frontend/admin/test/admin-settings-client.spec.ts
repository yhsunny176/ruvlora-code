import { describe, expect, it } from 'vitest';
import {
  emptyGeneralForm,
  generalFormToInput,
  generalToForm,
  invoiceStoreFrom,
  redirectFormToInput,
  redirectToForm,
  emptySeoForm,
  seoFormToInput,
  seoToForm,
  settingsTabFrom,
  zoneFormToInput,
  zoneToForm,
} from '@/lib/admin-settings-client';

describe('generalFormToInput', () => {
  it('turns blank optional fields into null and keeps the rest', () => {
    const result = generalFormToInput({
      ...emptyGeneralForm(),
      storeName: '  Ruvlora ',
      supportPhone: '+8801751832763',
    });
    expect(result).toEqual({
      ok: true,
      input: {
        storeName: 'Ruvlora',
        logoUrl: null,
        supportPhone: '+8801751832763',
        supportEmail: null,
        address: null,
        invoiceAddress: null,
      },
    });
  });

  it('returns one inline error per invalid field', () => {
    const result = generalFormToInput({
      ...emptyGeneralForm(),
      storeName: ' ',
      supportEmail: 'not-an-email',
      logoUrl: 'http://insecure.example.com/logo.png',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(['logoUrl', 'storeName', 'supportEmail']);
    expect(result.errors.supportEmail).toBe('Invalid email');
  });

  it('round-trips saved settings through the form', () => {
    const saved = {
      storeName: 'Ruvlora',
      logoUrl: 'https://media.example.com/logo.webp',
      supportPhone: null,
      supportEmail: 'help@example.com',
      address: 'Dhanmondi, Dhaka',
      invoiceAddress: null,
    };
    expect(generalFormToInput(generalToForm(saved))).toEqual({ ok: true, input: saved });
    expect(generalToForm(null)).toEqual(emptyGeneralForm());
  });
});

describe('invoiceStoreFrom', () => {
  const fallback = { name: 'Ruvlora', email: 'fallback@example.com', address: null };

  it('prefers the invoice address, then the store address', () => {
    const general = {
      storeName: 'Ruvlora BD',
      logoUrl: null,
      supportPhone: null,
      supportEmail: 'help@example.com',
      address: 'Shop address',
      invoiceAddress: 'Invoice address',
    };
    expect(invoiceStoreFrom(general, fallback)).toEqual({
      name: 'Ruvlora BD',
      email: 'help@example.com',
      address: 'Invoice address',
    });
    expect(invoiceStoreFrom({ ...general, invoiceAddress: null }, fallback).address).toBe(
      'Shop address',
    );
  });

  it('falls back when settings are missing or empty', () => {
    expect(invoiceStoreFrom(null, fallback)).toBe(fallback);
    expect(
      invoiceStoreFrom(
        {
          storeName: 'Ruvlora',
          logoUrl: null,
          supportPhone: null,
          supportEmail: null,
          address: null,
          invoiceAddress: null,
        },
        fallback,
      ).email,
    ).toBe('fallback@example.com');
  });
});

describe('settingsTabFrom', () => {
  it('defaults unknown tabs to general', () => {
    expect(settingsTabFrom(null)).toBe('general');
    expect(settingsTabFrom('nope')).toBe('general');
    expect(settingsTabFrom('general')).toBe('general');
    expect(settingsTabFrom('delivery')).toBe('delivery');
    expect(settingsTabFrom('seo')).toBe('seo');
  });
});

describe('seo form', () => {
  it('starts with a valid default and round-trips saved settings', () => {
    const result = seoFormToInput(emptySeoForm());
    expect(result.ok).toBe(true);
    if (result.ok) expect(seoToForm(result.input)).toEqual(emptySeoForm());
  });

  it('uppercases tracking IDs and turns blanks into null', () => {
    const result = seoFormToInput({
      ...emptySeoForm(),
      ga4MeasurementId: ' g-abc123xyz ',
      gtmContainerId: '',
    });
    expect(result).toMatchObject({
      ok: true,
      input: { ga4MeasurementId: 'G-ABC123XYZ', gtmContainerId: null, ogImageUrl: null },
    });
  });

  it('rejects invalid IDs and a template without %s', () => {
    const result = seoFormToInput({
      ...emptySeoForm(),
      titleTemplate: 'Ruvlora',
      ga4MeasurementId: 'UA-12345',
      gtmContainerId: 'GTM-1',
      ogImageUrl: 'http://insecure.example.com/og.png',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual([
        'ga4MeasurementId',
        'gtmContainerId',
        'ogImageUrl',
        'titleTemplate',
      ]);
    }
  });
});

describe('delivery zone form', () => {
  const zone = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Inside Dhaka',
    charge: '70.00',
    coverageAreas: null,
    estimatedDeliveryDays: '1-2 Days',
    isActive: true,
  };

  it('round-trips a zone into the PATCH body with the charge as a number', () => {
    const form = zoneToForm(zone);
    expect(form).toEqual({ charge: '70', coverageAreas: '', estimatedDeliveryDays: '1-2 Days' });
    expect(zoneFormToInput({ ...form, charge: ' 85.5 ', coverageAreas: ' Dhaka city ' })).toEqual({
      ok: true,
      input: { charge: 85.5, coverageAreas: 'Dhaka city', estimatedDeliveryDays: '1-2 Days' },
    });
    expect(zoneFormToInput(form)).toMatchObject({ ok: true, input: { coverageAreas: null } });
  });

  it('rejects a blank, non-numeric or negative charge and too-short days', () => {
    for (const charge of ['', 'abc', '-5']) {
      const result = zoneFormToInput({ ...zoneToForm(zone), charge });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.charge).toBeTruthy();
    }
    const days = zoneFormToInput({ ...zoneToForm(zone), estimatedDeliveryDays: '1' });
    expect(days.ok ? null : Object.keys(days.errors)).toEqual(['estimatedDeliveryDays']);
  });
});

describe('redirect form', () => {
  it('trims paths and sends the status as a number', () => {
    expect(
      redirectFormToInput({ sourcePath: ' /old ', targetPath: '/new', statusCode: '302' }),
    ).toEqual({ ok: true, input: { sourcePath: '/old', targetPath: '/new', statusCode: 302 } });
  });

  it('accepts an absolute http(s) target', () => {
    const result = redirectFormToInput({
      sourcePath: '/promo',
      targetPath: 'https://example.com/x',
      statusCode: '301',
    });
    expect(result.ok).toBe(true);
  });

  it('requires the source to start with /', () => {
    const result = redirectFormToInput({
      sourcePath: 'old',
      targetPath: '/new',
      statusCode: '301',
    });
    expect(result).toEqual({
      ok: false,
      errors: { sourcePath: 'Source must start with / and have no spaces' },
    });
  });

  it('rejects a self-loop even with a trailing slash', () => {
    const result = redirectFormToInput({ sourcePath: '/a/', targetPath: '/a', statusCode: '301' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.targetPath).toMatch(/same path/);
  });

  it('prefills from a saved redirect', () => {
    expect(
      redirectToForm({
        id: 'r1',
        sourcePath: '/a',
        targetPath: '/b',
        statusCode: 302,
        isActive: true,
        hitCount: 3,
        createdAt: '2026-12-09T00:00:00.000Z',
      }),
    ).toEqual({ sourcePath: '/a', targetPath: '/b', statusCode: '302' });
  });
});
