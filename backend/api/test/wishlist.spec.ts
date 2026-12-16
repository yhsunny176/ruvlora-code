import { planWishlistMerge } from '../src/modules/orders/wishlist.service';

const [A, B, C, D] = ['a', 'b', 'c', 'd'];
const live = new Set([A, B, C, D]);

describe('planWishlistMerge (guest list joins the account on sign-in)', () => {
  it('adds only products the account has not saved, in guest order', () => {
    expect(planWishlistMerge([B], [C, B, A], live)).toEqual([C, A]);
  });

  it('is idempotent: merging the same list again adds nothing', () => {
    const first = planWishlistMerge([], [A, B], live);
    expect(planWishlistMerge(first, [A, B], live)).toEqual([]);
  });

  it('drops duplicates and products that are gone or unpublished', () => {
    expect(planWishlistMerge([], [A, A, 'gone', B], live)).toEqual([A, B]);
  });

  it('stops at the cap, keeping the newest guest items', () => {
    expect(planWishlistMerge([A, B], [C, D], live, 3)).toEqual([C]);
    expect(planWishlistMerge([A, B, C], [D], live, 3)).toEqual([]);
  });
});
