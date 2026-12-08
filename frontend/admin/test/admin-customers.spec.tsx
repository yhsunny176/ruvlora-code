import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AdminCustomerListItem } from '@ruvlora/shared';
import {
  addressFormToInput,
  addressToForm,
  buildCustomerListSearch,
  emptyAddressForm,
  formatCustomerAddress,
  customerListHref,
  customerOutcomeTone,
  parseCustomerListUrl,
  customerFormToInput,
  emptyCustomerForm,
  validateBlockReason,
} from '@/lib/admin-customers-client';
import { customerPickerQuery } from '@/lib/manual-order';
import { CustomerSuggestionRow } from '@/components/orders/manual/customer-search-field';
import { CustomersTable } from '@/components/customers/customers-table';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const customer = (overrides: Partial<AdminCustomerListItem> = {}): AdminCustomerListItem => ({
  id: '123e4567-e89b-12d3-a456-426614174020',
  phone: '01712345678',
  name: 'Rahim Uddin',
  email: null,
  district: 'Dhaka',
  orders: { total: 4, delivered: 2, cancelled: 1, returned: 1, open: 0 },
  totalSpent: 3450,
  lastOrderAt: '2026-12-01T06:00:00.000Z',
  isBlocked: false,
  createdAt: '2026-11-01T06:00:00.000Z',
  ...overrides,
});

describe('customer list URL', () => {
  it('reads known params and ignores bad ones', () => {
    expect(
      parseCustomerListUrl(new URLSearchParams('q=5678&segment=risky&sort=spent&page=2')),
    ).toEqual({ q: '5678', segment: 'risky', sort: 'spent', page: 2 });
    expect(parseCustomerListUrl(new URLSearchParams('segment=vip&sort=x&page=-1'))).toEqual({});
  });

  it('writes only non-default params', () => {
    expect(customerListHref({})).toBe('/customers');
    expect(customerListHref({ segment: 'all', sort: 'recent', page: 1 })).toBe('/customers');
    expect(customerListHref({ q: 'Rahim', segment: 'blocked', page: 3 })).toBe(
      '/customers?q=Rahim&segment=blocked&page=3',
    );
  });

  it('builds the API query with the page size', () => {
    expect(buildCustomerListSearch({ q: '017', limit: 20 })).toBe('?q=017&limit=20');
  });
});

describe('customerOutcomeTone', () => {
  it('flags customers by how many orders came back', () => {
    expect(
      customerOutcomeTone(
        customer({ orders: { total: 1, delivered: 0, cancelled: 0, returned: 0, open: 1 } }),
      ),
    ).toBe('none');
    expect(
      customerOutcomeTone(
        customer({ orders: { total: 3, delivered: 3, cancelled: 0, returned: 0, open: 0 } }),
      ),
    ).toBe('good');
    expect(
      customerOutcomeTone(
        customer({ orders: { total: 4, delivered: 3, cancelled: 1, returned: 0, open: 0 } }),
      ),
    ).toBe('watch');
    expect(customerOutcomeTone(customer())).toBe('risky');
  });
});

describe('validateBlockReason', () => {
  it('requires a reason up to 500 characters', () => {
    expect(validateBlockReason('  ')).toBe('Give a reason for blocking.');
    expect(validateBlockReason('x'.repeat(501))).toBe('Keep the reason under 500 characters.');
    expect(validateBlockReason('Refused 3 parcels')).toBeNull();
  });
});

describe('CustomersTable', () => {
  it('shows outcomes, spend and a blocked pill, linking to the detail page', () => {
    const html = renderToStaticMarkup(
      <CustomersTable
        items={[customer(), customer({ id: 'b', isBlocked: true, name: 'Karim' })]}
      />,
    );
    const t = text(html);
    expect(html).toContain('href="/customers/123e4567-e89b-12d3-a456-426614174020"');
    expect(t).toContain('Rahim Uddin');
    expect(t).toContain('01712345678');
    expect(t).toContain('2 delivered');
    expect(t).toContain('1 cancelled');
    expect(t).toContain('1 returned');
    expect(t).toContain('Blocked');
    expect(t).toContain('Active');
  });
});

describe('customerFormToInput', () => {
  it('returns the parsed input when the form is valid', () => {
    expect(
      customerFormToInput({
        ...emptyCustomerForm(),
        name: 'Rahim',
        phone: '+8801712345678',
        city: 'Mirpur',
      }),
    ).toEqual({
      ok: true,
      input: {
        name: 'Rahim',
        phone: '01712345678',
        email: null,
        address: null,
        city: 'Mirpur',
        district: null,
      },
    });
  });

  it('returns one message per bad field', () => {
    const result = customerFormToInput({ ...emptyCustomerForm(), name: 'R', phone: '123' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(['name', 'phone']);
    }
  });
});

describe('customerPickerQuery', () => {
  it('lists recent customers when empty, searches 4+ digits or 2+ letters, else waits', () => {
    expect(customerPickerQuery('')).toBe('');
    expect(customerPickerQuery('  ')).toBe('');
    expect(customerPickerQuery('017')).toBeNull();
    expect(customerPickerQuery('5678')).toBe('5678');
    expect(customerPickerQuery('R')).toBeNull();
    expect(customerPickerQuery(' Ra ')).toBe('Ra');
  });
});

describe('CustomerSuggestionRow', () => {
  it('says "No orders yet" for a customer added by hand', () => {
    const html = renderToStaticMarkup(
      <CustomerSuggestionRow
        customer={{
          customerId: '123e4567-e89b-12d3-a456-426614174020',
          phone: '01712345678',
          name: 'Rahim',
          email: null,
          address: null,
          district: null,
          city: 'Mirpur',
          orderCount: 0,
          lastOrderAt: null,
          addresses: [],
        }}
      />,
    );
    expect(text(html)).toContain('No orders yet');
    expect(text(html)).toContain('01712345678 · Mirpur');
  });
});

describe('address helpers', () => {
  it('turns the form into API input (blank parts become null)', () => {
    expect(
      addressFormToInput({
        label: ' Office ',
        district: 'Dhaka',
        city: '',
        address: ' Plot 7, Road 90 ',
        isDefault: true,
      }),
    ).toEqual({
      ok: true,
      input: {
        label: 'Office',
        district: 'Dhaka',
        city: null,
        address: 'Plot 7, Road 90',
        isDefault: true,
      },
    });
  });

  it('reports a too-short address', () => {
    const result = addressFormToInput({ ...emptyAddressForm(), address: 'ab' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.address).toMatch(/full address/);
  });

  it('formats an address on one line and fills the edit form', () => {
    const saved = {
      id: '123e4567-e89b-12d3-a456-426614174060',
      label: 'Home',
      district: 'Dhaka',
      city: 'Mirpur',
      address: 'House 1, Road 2',
      isDefault: false,
      lastUsedAt: null,
    };
    expect(formatCustomerAddress(saved)).toBe('House 1, Road 2, Mirpur, Dhaka');
    expect(formatCustomerAddress({ ...saved, city: null, district: null })).toBe('House 1, Road 2');
    expect(addressToForm(saved)).toEqual({
      label: 'Home',
      district: 'Dhaka',
      city: 'Mirpur',
      address: 'House 1, Road 2',
      isDefault: false,
    });
  });
});
