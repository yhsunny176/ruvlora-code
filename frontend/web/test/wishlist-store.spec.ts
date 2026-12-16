import { describe, expect, it } from 'vitest';
import { wishlistSyncStep } from '@/lib/use-wishlist';
import { toggledIds } from '@/stores/wishlist-store';

describe('toggledIds', () => {
  it('puts a newly saved product first and never duplicates it', () => {
    expect(toggledIds(['a', 'b'], 'c', true)).toEqual(['c', 'a', 'b']);
    expect(toggledIds(['a', 'b'], 'b', true)).toEqual(['b', 'a']);
  });

  it('removes a product', () => {
    expect(toggledIds(['a', 'b'], 'a', false)).toEqual(['b']);
  });
});

describe('wishlistSyncStep (guest list and sign-in)', () => {
  it('merges a guest list into the account on sign-in', () => {
    expect(wishlistSyncStep(null, 'u1', ['a', 'b'])).toEqual({
      kind: 'merge',
      productIds: ['a', 'b'],
    });
  });

  it('loads the account list when there is nothing to merge or it was merged before', () => {
    expect(wishlistSyncStep(null, 'u1', [])).toEqual({ kind: 'fetch' });
    expect(wishlistSyncStep('u1', 'u1', ['a'])).toEqual({ kind: 'fetch' });
  });

  it("never merges another account's list into this one", () => {
    expect(wishlistSyncStep('u2', 'u1', ['a'])).toEqual({ kind: 'fetch' });
  });

  it("forgets an account's list on sign-out but keeps a guest list", () => {
    expect(wishlistSyncStep('u1', null, ['a'])).toEqual({ kind: 'clear' });
    expect(wishlistSyncStep(null, null, ['a'])).toEqual({ kind: 'none' });
  });
});

describe('orderByWishlist', () => {
  it('shows products newest-saved first and drops ones no longer on sale', async () => {
    const { orderByWishlist } = await import('@/components/wishlist/wishlist-page-client');
    const items = [{ id: 'a' }, { id: 'c' }] as never[];
    expect(orderByWishlist(items, ['c', 'b', 'a']).map((p) => (p as { id: string }).id)).toEqual([
      'c',
      'a',
    ]);
  });
});
