import { describe, expect, it } from 'vitest';
import {
  emptyGeneralForm,
  generalFormToInput,
  generalToForm,
  invoiceStoreFrom,
  settingsTabFrom,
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
  });
});
