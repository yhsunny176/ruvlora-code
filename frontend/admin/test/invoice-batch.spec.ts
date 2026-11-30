import { describe, expect, it } from 'vitest';
import {
  INVOICE_LAYOUT_STORAGE_KEY,
  MAX_BULK_INVOICES,
  bulkInvoicesHref,
  parseInvoiceIds,
  readInvoiceLayout,
  writeInvoiceLayout,
} from '@/lib/invoice-batch';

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
