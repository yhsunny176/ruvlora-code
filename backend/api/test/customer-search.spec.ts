import 'reflect-metadata';
import { AdminCustomerSearchQuerySchema, AdminCustomerSearchResponseSchema } from '@ruvlora/shared';
import { db } from '../src/database';
import {
  CUSTOMER_SEARCH_LIMIT,
  customerSearchTerm,
  searchOrderCustomers,
  toCustomerSuggestion,
  type CustomerSearchRawRow,
} from '../src/modules/orders/customer-search.query';

const customerId = '123e4567-e89b-12d3-a456-426614174040';
const addressId = '123e4567-e89b-12d3-a456-426614174041';

const raw = (overrides: Partial<CustomerSearchRawRow> = {}): CustomerSearchRawRow => ({
  customerId,
  phone: '+8801712345678',
  fullName: 'Rahim',
  email: null,
  defaultAddress: 'Old address',
  defaultCity: 'Old city',
  lastName: 'Rahim Uddin',
  lastEmail: 'rahim@example.com',
  lastAddress: 'House 12, Road 5',
  lastCity: 'Mirpur',
  lastDistrict: 'Dhaka',
  lastOrderAt: '2026-12-05 04:00:00+00',
  orderCount: '3',
  ...overrides,
});

describe('customerSearchTerm', () => {
  it('treats 4+ digits as part of a phone number, in local form', () => {
    expect(customerSearchTerm('5678')).toEqual({ kind: 'phone', digits: '5678' });
    expect(customerSearchTerm(' 017 1234 ')).toEqual({ kind: 'phone', digits: '0171234' });
    expect(customerSearchTerm('+8801712')).toEqual({ kind: 'phone', digits: '01712' });
  });

  it('treats 2+ other characters as part of a name', () => {
    expect(customerSearchTerm('Ra')).toEqual({ kind: 'name', text: 'Ra' });
    expect(customerSearchTerm('  rahim uddin ')).toEqual({ kind: 'name', text: 'rahim uddin' });
  });

  it('ignores searches too short to be useful', () => {
    expect(customerSearchTerm('')).toBeNull();
    expect(customerSearchTerm('R')).toBeNull();
    expect(customerSearchTerm('017')).toBeNull();
    expect(customerSearchTerm('12')).toBeNull();
  });
});

describe('toCustomerSuggestion', () => {
  it('uses the saved name and default address, with the local phone', () => {
    const suggestion = toCustomerSuggestion(
      raw({
        email: 'saved@example.com',
        addresses: [
          {
            id: addressId,
            label: 'Office',
            district: 'Dhaka',
            city: 'Gulshan',
            address: 'Plot 7, Road 90',
            isDefault: true,
          },
        ],
      }),
    );
    expect(suggestion).toEqual({
      customerId,
      phone: '01712345678',
      name: 'Rahim',
      email: 'saved@example.com',
      address: 'Plot 7, Road 90',
      district: 'Dhaka',
      city: 'Gulshan',
      orderCount: 3,
      lastOrderAt: '2026-12-05T04:00:00.000Z',
      addresses: [
        {
          id: addressId,
          label: 'Office',
          district: 'Dhaka',
          city: 'Gulshan',
          address: 'Plot 7, Road 90',
          isDefault: true,
        },
      ],
    });
  });

  it('falls back to the latest order when nothing is saved', () => {
    expect(toCustomerSuggestion(raw({ fullName: '', addresses: null }))).toMatchObject({
      name: 'Rahim Uddin',
      email: 'rahim@example.com',
      address: 'House 12, Road 5',
      district: 'Dhaka',
      city: 'Mirpur',
      addresses: [],
    });
  });

  it('shows the number that matched a phone search', () => {
    expect(toCustomerSuggestion(raw({ matchedPhone: '01812345678' })).phone).toBe('01812345678');
  });
});

describe('searchOrderCustomers', () => {
  afterEach(() => jest.restoreAllMocks());

  it('runs one statement and returns valid suggestions', async () => {
    const execute = jest
      .spyOn(db, 'execute')
      .mockResolvedValue({ rows: [raw(), raw({ phone: '01999888777' })] } as never);
    const result = await searchOrderCustomers('5678');
    expect(execute).toHaveBeenCalledTimes(1);
    expect(AdminCustomerSearchResponseSchema.safeParse(result).success).toBe(true);
    expect(result.items.map((item) => item.phone)).toEqual(['01712345678', '01999888777']);
  });

  it('skips the database for a search that is too short', async () => {
    const execute = jest.spyOn(db, 'execute');
    await expect(searchOrderCustomers('017')).resolves.toEqual({ items: [] });
    expect(execute).not.toHaveBeenCalled();
  });

  it('lists the most recent customers for an empty search (picker opened)', async () => {
    const execute = jest
      .spyOn(db, 'execute')
      .mockResolvedValue({ rows: [raw({ lastOrderAt: null, orderCount: 0 })] } as never);
    const result = await searchOrderCustomers('');
    expect(execute).toHaveBeenCalledTimes(1);
    expect(result.items[0]).toMatchObject({ orderCount: 0, lastOrderAt: null });
    expect(AdminCustomerSearchResponseSchema.safeParse(result).success).toBe(true);
  });

  it('caps the list', () => {
    expect(CUSTOMER_SEARCH_LIMIT).toBe(8);
  });
});

describe('AdminCustomerSearchQuerySchema', () => {
  it('trims, allows empty (recent customers) and otherwise requires 2–60 characters', () => {
    expect(AdminCustomerSearchQuerySchema.parse({ q: '  ra ' })).toEqual({ q: 'ra' });
    expect(AdminCustomerSearchQuerySchema.parse({})).toEqual({ q: '' });
    expect(AdminCustomerSearchQuerySchema.parse({ q: '  ' })).toEqual({ q: '' });
    expect(AdminCustomerSearchQuerySchema.safeParse({ q: 'r' }).success).toBe(false);
    expect(AdminCustomerSearchQuerySchema.safeParse({ q: 'x'.repeat(61) }).success).toBe(false);
  });
});
