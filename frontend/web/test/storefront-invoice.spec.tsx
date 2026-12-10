import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { buildInvoiceView } from '@ruvlora/shared';
import { InvoiceDocument } from '@ruvlora/shared/invoice-document';
import {
  STOREFRONT_INVOICE_STORE,
  StorefrontInvoice,
} from '@/components/invoice/storefront-invoice';
import { INVOICE_FIXTURE } from './fixtures/invoice';

// React 19 adds image-preload <link> tags at the top of each render; compare the markup itself.
const withoutPreloads = (html: string) => html.replace(/<link rel="preload"[^>]*\/>/g, '');

describe('storefront invoice', () => {
  it('renders exactly the admin invoice document for the same order', () => {
    const page = renderToStaticMarkup(
      <StorefrontInvoice
        data={INVOICE_FIXTURE}
        store={STOREFRONT_INVOICE_STORE}
        backHref="/order-success/RL-20261210-AB12"
        backLabel="Back to order"
      />,
    );
    const adminDocument = renderToStaticMarkup(
      <InvoiceDocument view={buildInvoiceView(INVOICE_FIXTURE)} store={STOREFRONT_INVOICE_STORE} />,
    );

    expect(withoutPreloads(page)).toContain(withoutPreloads(adminDocument));
    expect(page).toContain('INV-20261210-AB12');
    expect(page).toContain('Print / Save as PDF');
  });
});
