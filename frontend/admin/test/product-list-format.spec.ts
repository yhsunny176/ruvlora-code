import { describe, expect, it } from 'vitest';
import {
  formatDiscountLabel,
  formatListDate,
  toCsv,
  toProductExportRows,
} from '@/lib/product-list-format';
import type { AdminProductListItem } from '@/lib/admin-products-client';

const item: AdminProductListItem = {
  id: 'p1',
  name: 'Oud Royale, "Night"',
  slug: 'oud-royale',
  concentration: 'EDP',
  gender: 'unisex',
  skuPrefix: 'OUD',
  isActive: true,
  brandId: 'b1',
  brandName: 'Ruvlora',
  sku: 'OUD-100',
  purchasePrice: '1200.00',
  price: '2500.00',
  discountType: 'percentage',
  discountValue: '40.00',
  variantCount: 2,
  totalStock: 12,
  stockState: 'in_stock',
  primaryImage: null,
  createdAt: '2026-11-01T20:00:00.000Z',
  updatedAt: '2026-11-01T20:00:00.000Z',
};

describe('formatDiscountLabel', () => {
  it('shows None when there is no discount', () => {
    expect(formatDiscountLabel(null, null)).toBe('None');
    expect(formatDiscountLabel('percentage', '0.00')).toBe('None');
  });

  it('formats percentage and flat discounts', () => {
    expect(formatDiscountLabel('percentage', '40.00')).toBe('40%');
    expect(formatDiscountLabel('percentage', '12.50')).toBe('12.5%');
    expect(formatDiscountLabel('flat', '200.00')).toBe('৳200');
  });
});

describe('formatListDate', () => {
  it('renders dd/mm/yy in Bangladesh time', () => {
    // 20:00 UTC on 1 Nov is 02:00 on 2 Nov in Dhaka.
    expect(formatListDate('2026-11-01T20:00:00.000Z')).toBe('02/11/26');
  });
});

describe('toProductExportRows', () => {
  it('maps list items to plain export columns', () => {
    expect(toProductExportRows([item])).toEqual([
      {
        Product: 'Oud Royale, "Night"',
        Brand: 'Ruvlora',
        SKU: 'OUD-100',
        Concentration: 'EDP',
        Created: '02/11/26',
        Stock: 'In stock',
        Units: 12,
        'Purchase price (BDT)': 1200,
        'Sale price (BDT)': 2500,
        Discount: '40%',
        Status: 'Published',
      },
    ]);
  });

  it('drops the purchase price column when the API omitted it', () => {
    const { purchasePrice: _hidden, ...noCost } = item;
    const [row] = toProductExportRows([noCost as typeof item]);
    expect(row).not.toHaveProperty('Purchase price (BDT)');
    expect(row).toHaveProperty('Sale price (BDT)', 2500);
  });
});

describe('toCsv', () => {
  it('quotes values containing commas, quotes or newlines', () => {
    const csv = toCsv([{ a: 'x,y', b: 'say "hi"', c: 3 }]);
    expect(csv).toBe('a,b,c\r\n"x,y","say ""hi""",3');
  });

  it('neutralises spreadsheet formula injection', () => {
    expect(toCsv([{ a: '=SUM(A1)' }])).toBe("a\r\n'=SUM(A1)");
  });

  it('returns an empty string for no rows', () => {
    expect(toCsv([])).toBe('');
  });
});
