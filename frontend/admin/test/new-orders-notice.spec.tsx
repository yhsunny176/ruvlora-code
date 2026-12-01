import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { NewOrdersNotice } from '@/components/orders/new-orders-notice';

const noop = (): void => undefined;

describe('NewOrdersNotice', () => {
  it('keeps an empty live region when nothing is new', () => {
    const html = renderToStaticMarkup(<NewOrdersNotice count={0} onShow={noop} />);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('new order');
  });

  it('names one order in the singular', () => {
    const html = renderToStaticMarkup(<NewOrdersNotice count={1} onShow={noop} />);
    expect(html).toContain('1 new order from the storefront');
    expect(html).toContain('Show it');
  });

  it('names several orders in the plural', () => {
    const html = renderToStaticMarkup(<NewOrdersNotice count={4} onShow={noop} />);
    expect(html).toContain('4 new orders from the storefront');
    expect(html).toContain('Show them');
  });
});
