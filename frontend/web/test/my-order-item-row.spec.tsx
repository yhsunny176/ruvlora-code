import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MyOrderItemRow } from '@/components/account/my-order-detail';

const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const item = {
  productName: 'Oud Noir',
  variantLabel: '10 ml · Travel Decant',
  quantity: 1,
  unitPrice: 500,
  totalPrice: 500,
  image: null,
};

describe('MyOrderItemRow', () => {
  it('shows a paid line with its price', () => {
    const t = text(renderToStaticMarkup(<MyOrderItemRow item={item} />));
    expect(t).toMatch(/Qty 1 × ৳\s?500/);
    expect(t).not.toContain('Gift');
  });

  it('shows a gift with a Gift pill and Free, never ৳0', () => {
    const t = text(
      renderToStaticMarkup(
        <MyOrderItemRow item={{ ...item, unitPrice: 0, totalPrice: 0, isGift: true }} />,
      ),
    );
    expect(t).toContain('Gift');
    expect(t).toContain('Qty 1 · Free gift');
    expect(t).toContain('Free');
    expect(t).not.toMatch(/৳\s?0/);
  });

  it('shows a gift at a special price with the Gift pill and its price', () => {
    const t = text(
      renderToStaticMarkup(
        <MyOrderItemRow item={{ ...item, unitPrice: 200, totalPrice: 200, isGift: true }} />,
      ),
    );
    expect(t).toContain('Gift');
    expect(t).toMatch(/Qty 1 × ৳\s?200/);
    expect(t).not.toContain('Free');
  });
});
