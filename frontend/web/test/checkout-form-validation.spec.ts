import { describe, expect, it } from 'vitest';
import {
  checkoutFieldErrorsFromApi,
  validateCheckoutForm,
  type CheckoutFormValues,
} from '@/lib/checkout-client';

const valid: CheckoutFormValues = {
  customerName: 'Test Customer',
  customerPhone: '01711111111',
  customerEmail: '',
  deliveryDistrict: 'Dhaka',
  deliveryThana: 'Gulshan',
  deliveryAddress: 'House 1',
  orderNotes: '',
};

describe('validateCheckoutForm (F-29: same limits as CreateOrderDtoSchema)', () => {
  it('accepts a complete form', () => {
    expect(validateCheckoutForm(valid)).toEqual({});
  });

  it('accepts a 150-character name and rejects 151', () => {
    expect(validateCheckoutForm({ ...valid, customerName: 'a'.repeat(150) })).toEqual({});
    expect(validateCheckoutForm({ ...valid, customerName: 'a'.repeat(151) })).toHaveProperty(
      'customerName',
    );
  });

  it('rejects an address that would make the sent address longer than 500 characters', () => {
    // Sent as "<address>, <thana>, <district>": 2 + 7 + 2 + 5 = 16 extra characters.
    expect(validateCheckoutForm({ ...valid, deliveryAddress: 'a'.repeat(484) })).toEqual({});
    expect(validateCheckoutForm({ ...valid, deliveryAddress: 'a'.repeat(485) })).toHaveProperty(
      'deliveryAddress',
    );
  });

  it('flags every missing required field', () => {
    const errors = validateCheckoutForm({
      ...valid,
      customerName: ' ',
      customerPhone: '123',
      customerEmail: 'nope',
      deliveryDistrict: '',
      deliveryThana: '',
      deliveryAddress: 'abc',
      orderNotes: 'a'.repeat(501),
    });
    expect(Object.keys(errors).sort()).toEqual(
      [
        'customerEmail',
        'customerName',
        'customerPhone',
        'deliveryAddress',
        'deliveryCity',
        'deliveryDistrict',
        'orderNotes',
      ].sort(),
    );
  });
});

describe('checkoutFieldErrorsFromApi', () => {
  it('keeps form fields, including deliveryDistrict, and drops the rest', () => {
    expect(
      checkoutFieldErrorsFromApi([
        { field: 'deliveryDistrict', message: 'District is required' },
        { field: 'customerName', message: 'Too long' },
        { field: 'items', message: 'Bad item' },
      ]),
    ).toEqual({ deliveryDistrict: 'District is required', customerName: 'Too long' });
  });
});
