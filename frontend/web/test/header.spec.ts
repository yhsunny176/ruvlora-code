import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { DEFAULT_SEARCH_PLACEHOLDER, StorefrontHeader } from '@/components/layout/header';
import { StorefrontFooter } from '@/components/layout/footer';
import { formatCartItemsLabel } from '@/lib/utils';

describe('StorefrontHeader & StorefrontFooter (menu.jpg reference)', () => {
  it('formats cart item counts accurately for singular and plural states', () => {
    expect(formatCartItemsLabel(3)).toBe('3 Items');
    expect(formatCartItemsLabel(1)).toBe('1 Item');
    expect(formatCartItemsLabel(0)).toBe('0 Items');
  });

  it('renders the Ruvlora brand logo, exact search placeholder, and 3 Items cart indicator from menu.jpg', () => {
    const html = renderToStaticMarkup(React.createElement(StorefrontHeader, { cartItemCount: 3 }));

    expect(html).toContain('/logo/ruvlora-logo-primary.svg');
    expect(html).toContain(DEFAULT_SEARCH_PLACEHOLDER);
    expect(html).toContain('3 Items');
    expect(html).toContain('aria-label="Shopping bag, 3 Items"');
    expect(html).toContain('aria-label="Wishlist"');
    expect(html).toContain('aria-label="Customer account"');
  });

  it('renders the StorefrontFooter with delivery zone rates, phone contact, and BDT currency indicator', () => {
    const html = renderToStaticMarkup(React.createElement(StorefrontFooter));

    expect(html).toContain('Inside Dhaka ৳80');
    expect(html).toContain('Sub-Dhaka ৳120');
    expect(html).toContain('Outside Dhaka ৳150');
    expect(html).toContain('Currency: BDT (৳)');
    expect(html).toContain('tel:+8801700000000');
  });
});
