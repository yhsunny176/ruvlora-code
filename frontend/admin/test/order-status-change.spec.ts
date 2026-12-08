import { describe, expect, it } from 'vitest';
import {
  bulkStatusToast,
  statusChangeOptions,
  validateStatusNote,
} from '@/lib/order-status-change';

describe('statusChangeOptions', () => {
  it('offers every status except the current one, in workflow order', () => {
    expect(statusChangeOptions('pending').map((o) => o.status)).toEqual([
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'returned',
      'cancelled',
    ]);
    expect(statusChangeOptions('cancelled').map((o) => o.status)).toContain('processing');
  });

  it('offers every status when several orders with mixed statuses are changed', () => {
    expect(statusChangeOptions(null)).toHaveLength(7);
  });

  it('marks cancel and return as restocking and needing a typed reason', () => {
    const options = statusChangeOptions('pending');
    const shipped = options.find((o) => o.status === 'shipped');
    const cancelled = options.find((o) => o.status === 'cancelled');
    expect(shipped).toMatchObject({ restocks: false, reopens: false, reasonRequired: false });
    expect(cancelled).toMatchObject({ restocks: true, reasonRequired: true, defaultNote: '' });
  });

  it('flags reopening a cancelled or returned order (stock is taken again)', () => {
    const options = statusChangeOptions('returned');
    expect(options.find((o) => o.status === 'processing')).toMatchObject({
      reopens: true,
      restocks: false,
    });
    // Cancelled <-> returned: items are already back in stock, nothing to restock.
    expect(options.find((o) => o.status === 'cancelled')).toMatchObject({
      reopens: false,
      restocks: false,
      reasonRequired: true,
    });
  });
});

describe('validateStatusNote', () => {
  it('needs a reason of at least 2 characters for cancel/return', () => {
    expect(validateStatusNote('cancelled', '')).toBe('Enter a reason for cancelling.');
    expect(validateStatusNote('returned', ' x ')).toBe('Enter a reason for the return.');
    expect(validateStatusNote('cancelled', 'Customer changed mind')).toBeNull();
  });

  it('lets routine changes go without a note and caps notes at 500 characters', () => {
    expect(validateStatusNote('confirmed', ' ')).toBeNull();
    expect(validateStatusNote('processing', '')).toBeNull();
    expect(validateStatusNote('shipped', 'x'.repeat(501))).toBe(
      'Keep the note under 500 characters.',
    );
  });
});

describe('bulkStatusToast', () => {
  it('summarises a bulk change', () => {
    expect(bulkStatusToast('shipped', { done: [{}, {}], skipped: [] })).toEqual({
      kind: 'success',
      message: '2 orders marked as Shipped.',
    });
    expect(
      bulkStatusToast('delivered', {
        done: [{}],
        skipped: [{ reason: 'RL-2 is in the trash' }, { reason: 'RL-3 is already Delivered' }],
      }),
    ).toEqual({
      kind: 'warning',
      message:
        '1 order marked as Delivered, 2 skipped: RL-2 is in the trash; RL-3 is already Delivered',
    });
    expect(
      bulkStatusToast('processing', { done: [], skipped: [{ reason: 'RL-9: Not enough stock' }] }),
    ).toEqual({ kind: 'error', message: 'No orders changed: RL-9: Not enough stock' });
  });
});
