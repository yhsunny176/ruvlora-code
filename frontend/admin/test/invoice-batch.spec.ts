import { describe, expect, it } from 'vitest';
import {
  INVOICE_LAYOUT_STORAGE_KEY,
  MAX_BULK_INVOICES,
  bulkInvoicesHref,
  invoiceFileName,
  parseInvoiceIds,
  readInvoiceLayout,
  writeInvoiceLayout,
} from '@/lib/invoice-batch';
import { exportSafeImageUrl, invoiceImageFileName } from '@/lib/invoice-image';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

describe('parseInvoiceIds', () => {
  it('reads comma-separated ids, drops invalid ones and duplicates, keeps order', () => {
    expect(parseInvoiceIds(`${id(2)},x,${id(1)},${id(2)}`)).toEqual([id(2), id(1)]);
  });

  it('returns nothing for a missing value and caps the list', () => {
    expect(parseInvoiceIds(null)).toEqual([]);
    const many = Array.from({ length: 60 }, (_, i) => id(i)).join(',');
    expect(parseInvoiceIds(many)).toHaveLength(MAX_BULK_INVOICES);
  });
});

describe('invoiceFileName', () => {
  it('names one invoice or receipt after its order number', () => {
    expect(invoiceFileName(['RL-20261130-ZA7G'], 'a4')).toBe('Ruvlora-Invoice-RL-20261130-ZA7G');
    expect(invoiceFileName(['RL-20261130-ZA7G'], 'thermal')).toBe(
      'Ruvlora-Receipt-RL-20261130-ZA7G',
    );
  });

  it('names a batch by its first and last order numbers', () => {
    expect(invoiceFileName(['RL-1', 'RL-2', 'RL-3'], 'a4')).toBe('Ruvlora-Invoices-RL-1-to-RL-3');
    expect(invoiceFileName(['RL-1', 'RL-2'], 'thermal')).toBe('Ruvlora-Receipts-RL-1-to-RL-2');
  });

  it('keeps only file-safe characters and has a fallback', () => {
    expect(invoiceFileName(['RL 1/2'], 'a4')).toBe('Ruvlora-Invoice-RL-1-2');
    expect(invoiceFileName([], 'a4')).toBe('Ruvlora-Invoices');
  });
});

describe('invoiceImageFileName', () => {
  it('names each JPG after its order', () => {
    expect(invoiceImageFileName('RL-20261130-ZA7G', 'a4')).toBe(
      'Ruvlora-Invoice-RL-20261130-ZA7G.jpg',
    );
    expect(invoiceImageFileName('RL-20261130-ZA7G', 'thermal')).toBe(
      'Ruvlora-Receipt-RL-20261130-ZA7G.jpg',
    );
  });
});

describe('bulkInvoicesHref', () => {
  it('builds the bulk print URL', () => {
    expect(bulkInvoicesHref([id(1), id(2)])).toBe(`/orders/invoices?ids=${id(1)},${id(2)}`);
  });
});

describe('invoice layout preference', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
  };

  it('defaults to A4 and remembers the choice', () => {
    const storage = memory();
    expect(readInvoiceLayout(storage)).toBe('a4');
    writeInvoiceLayout('thermal', storage);
    expect(storage.getItem(INVOICE_LAYOUT_STORAGE_KEY)).toBe('thermal');
    expect(readInvoiceLayout(storage)).toBe('thermal');
  });

  it('ignores an unknown stored value and works without storage', () => {
    const storage = memory();
    storage.setItem(INVOICE_LAYOUT_STORAGE_KEY, 'letter');
    expect(readInvoiceLayout(storage)).toBe('a4');
    expect(readInvoiceLayout(null)).toBe('a4');
    expect(() => writeInvoiceLayout('a4', null)).not.toThrow();
  });
});

describe('exportSafeImageUrl', () => {
  const origin = 'https://admin.ruvlora.com';
  it('sends other-site images through the same-site image endpoint (no CORS needed)', () => {
    const src = 'https://pub-x.r2.dev/products/a b.webp';
    expect(exportSafeImageUrl(src, origin)).toBe(
      `/_next/image?url=${encodeURIComponent(src)}&w=256&q=75`,
    );
  });

  it('leaves same-site, data and blob images alone', () => {
    expect(exportSafeImageUrl(`${origin}/logo/ruvlora-logo-primary.svg`, origin)).toBeNull();
    expect(exportSafeImageUrl('data:image/png;base64,AAAA', origin)).toBeNull();
    expect(exportSafeImageUrl('blob:https://admin.ruvlora.com/1', origin)).toBeNull();
    expect(exportSafeImageUrl('', origin)).toBeNull();
  });
});
