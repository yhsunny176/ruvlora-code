import { describe, it, expect } from 'vitest';
import {
  AdminCustomerAddressInputSchema,
  AdminCustomerPhoneInputSchema,
  AdminCustomerUpdateSchema,
  customerAddressKey,
} from '../src';

describe('customerAddressKey', () => {
  it('ignores case, spacing and punctuation', () => {
    const a = customerAddressKey({
      district: 'Dhaka',
      city: 'Mirpur',
      address: 'House 12, Road 5,  Block-C.',
    });
    const b = customerAddressKey({
      district: 'dhaka ',
      city: 'MIRPUR',
      address: 'house 12 road 5 block c',
    });
    expect(a).toBe(b);
    expect(a).toBe('dhaka|mirpur|house 12 road 5 block c');
  });

  it('keeps different areas apart and handles missing parts', () => {
    expect(customerAddressKey({ district: null, city: null, address: 'Flat 2A' })).toBe(
      '||flat 2a',
    );
    expect(customerAddressKey({ district: 'Dhaka', city: 'Uttara', address: 'House 1' })).not.toBe(
      customerAddressKey({ district: 'Dhaka', city: 'Mirpur', address: 'House 1' }),
    );
  });

  it('keeps Bangla text as it is', () => {
    expect(customerAddressKey({ district: null, city: null, address: 'বাড়ি ১২,  রোড ৫' })).toBe(
      '||বাড়ি ১২ রোড ৫',
    );
  });
});

describe('AdminCustomerPhoneInputSchema', () => {
  it('stores 01… and an optional label', () => {
    expect(
      AdminCustomerPhoneInputSchema.parse({ phone: '+8801812345678', label: ' Office ' }),
    ).toEqual({ phone: '01812345678', label: 'Office', isPrimary: false });
    expect(AdminCustomerPhoneInputSchema.safeParse({ phone: '12345' }).success).toBe(false);
  });
});

describe('AdminCustomerAddressInputSchema', () => {
  it('needs an address; label, district and area are optional', () => {
    expect(
      AdminCustomerAddressInputSchema.parse({ address: ' House 1, Road 2 ', district: 'Dhaka' }),
    ).toEqual({
      label: null,
      district: 'Dhaka',
      city: null,
      address: 'House 1, Road 2',
      isDefault: false,
    });
    expect(AdminCustomerAddressInputSchema.safeParse({ address: 'ab' }).success).toBe(false);
  });

  it('rejects an unknown district', () => {
    expect(
      AdminCustomerAddressInputSchema.safeParse({ address: 'House 1', district: 'Atlantis' })
        .success,
    ).toBe(false);
  });
});

describe('AdminCustomerUpdateSchema', () => {
  it('trims the name and nulls an empty email', () => {
    expect(AdminCustomerUpdateSchema.parse({ name: ' Rahim ', email: '' })).toEqual({
      name: 'Rahim',
      email: null,
    });
  });
});
