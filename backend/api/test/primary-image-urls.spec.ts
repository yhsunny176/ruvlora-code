import { pickPrimaryImageUrls } from '../src/modules/catalog/products.service';

describe('pickPrimaryImageUrls', () => {
  it('prefers the primary image, else the first by sort order, per product', () => {
    const map = pickPrimaryImageUrls([
      { productId: 'a', imageUrl: 'https://cdn/a-1.webp', isPrimary: false },
      { productId: 'a', imageUrl: 'https://cdn/a-2.webp', isPrimary: true },
      { productId: 'a', imageUrl: 'https://cdn/a-3.webp', isPrimary: false },
      { productId: 'b', imageUrl: 'https://cdn/b-1.webp', isPrimary: false },
      { productId: 'b', imageUrl: 'https://cdn/b-2.webp', isPrimary: false },
    ]);
    expect(map).toEqual({ a: 'https://cdn/a-2.webp', b: 'https://cdn/b-1.webp' });
  });

  it('returns an empty map for no images', () => {
    expect(pickPrimaryImageUrls([])).toEqual({});
  });
});
