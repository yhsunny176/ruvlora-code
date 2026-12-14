import { describe, expect, it } from 'vitest';
import { CustomerAddressInputSchema, customerAddressKey } from '../src';

const valid = { district: 'Dhaka', city: 'Dhanmondi', address: 'House 12, Road 5, Flat 3B' };

describe('CustomerAddressInputSchema', () => {
  it('accepts a full address and trims it', () => {
    const parsed = CustomerAddressInputSchema.parse({ ...valid, address: `  ${valid.address} ` });
    expect(parsed.address).toBe(valid.address);
    expect(parsed.label).toBeNull();
  });

  it('turns a blank label into null', () => {
    expect(CustomerAddressInputSchema.parse({ ...valid, label: '  ' }).label).toBeNull();
    expect(CustomerAddressInputSchema.parse({ ...valid, label: ' Home ' }).label).toBe('Home');
  });

  it('rejects an unknown district, a missing thana and a too-short street address', () => {
    expect(CustomerAddressInputSchema.safeParse({ ...valid, district: 'Atlantis' }).success).toBe(
      false,
    );
    expect(CustomerAddressInputSchema.safeParse({ ...valid, city: '' }).success).toBe(false);
    expect(CustomerAddressInputSchema.safeParse({ ...valid, address: 'Road 5' }).success).toBe(
      false,
    );
  });
});

describe('customerAddressKey', () => {
  it('ignores case, spacing and punctuation so near-duplicates match', () => {
    expect(customerAddressKey(valid)).toBe(
      customerAddressKey({
        district: 'dhaka',
        city: 'DHANMONDI',
        address: 'house 12 road  5, flat 3b.',
      }),
    );
  });

  it('tells different addresses apart', () => {
    expect(customerAddressKey(valid)).not.toBe(
      customerAddressKey({ ...valid, address: 'House 14, Road 5, Flat 3B' }),
    );
  });
});
