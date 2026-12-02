import { describe, expect, it } from 'vitest';
import { statusChangeOptions, validateStatusNote } from '@/lib/order-status-change';

describe('statusChangeOptions', () => {
  it('offers only the next states the API allows', () => {
    expect(statusChangeOptions('pending').map((o) => o.status)).toEqual(['confirmed', 'cancelled']);
    expect(statusChangeOptions('shipped').map((o) => o.status)).toEqual([
      'delivered',
      'returned',
      'cancelled',
    ]);
    expect(statusChangeOptions('cancelled')).toEqual([]);
    expect(statusChangeOptions('returned')).toEqual([]);
  });

  it('marks cancel and return as restocking and needing a typed reason', () => {
    const [confirm, cancel] = statusChangeOptions('pending');
    expect(confirm).toMatchObject({ restocks: false, reasonRequired: false });
    expect(confirm?.defaultNote).toBeTruthy();
    expect(cancel).toMatchObject({ restocks: true, reasonRequired: true, defaultNote: '' });
  });
});

describe('validateStatusNote', () => {
  it('needs a reason of at least 2 characters for cancel/return', () => {
    expect(validateStatusNote('cancelled', '')).toBe('Enter a reason for cancelling.');
    expect(validateStatusNote('returned', ' x ')).toBe('Enter a reason for the return.');
    expect(validateStatusNote('cancelled', 'Customer changed mind')).toBeNull();
  });

  it('needs a short note for other changes and caps it at 500 characters', () => {
    expect(validateStatusNote('confirmed', ' ')).toBe('Add a short note (2+ characters).');
    expect(validateStatusNote('confirmed', 'ok')).toBeNull();
    expect(validateStatusNote('shipped', 'x'.repeat(501))).toBe(
      'Keep the note under 500 characters.',
    );
  });
});
