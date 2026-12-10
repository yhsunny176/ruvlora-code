import type { AdminStockState } from '@ruvlora/shared';
import type { AdminProductListItem } from '@/lib/admin-products-client';
import { formatBdt } from '@/lib/utils';

export const STOCK_STATE_LABELS: Record<AdminStockState, string> = {
  in_stock: 'In stock',
  low_stock: 'Low stock',
  out_of_stock: 'Out of stock',
};

const toAmount = (value: string | null | undefined): number => {
  const n = value === null || value === undefined ? 0 : Number(value);
  return Number.isFinite(n) ? n : 0;
};

export function formatDiscountLabel(
  type: string | null | undefined,
  value: string | null | undefined,
): string {
  const amount = toAmount(value);
  if (!type || amount <= 0) return 'None';
  if (type === 'percentage') return `${Number(amount.toFixed(2))}%`;
  return formatBdt(amount);
}

const listDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
});

/** dd/mm/yy in Bangladesh time, matching the order and product lists. */
export function formatListDate(iso: string): string {
  return listDateFormatter.format(new Date(iso));
}

export type ProductExportRow = Record<string, string | number>;

export function toProductExportRows(items: AdminProductListItem[]): ProductExportRow[] {
  return items.map((item) => ({
    Product: item.name,
    Brand: item.brandName ?? '',
    SKU: item.sku ?? '',
    Concentration: item.concentration,
    Created: formatListDate(item.createdAt),
    Stock: STOCK_STATE_LABELS[item.stockState],
    Units: item.totalStock,
    // The API omits the key for admins without products.costPrice; drop the column then.
    ...('purchasePrice' in item ? { 'Purchase price (BDT)': toAmount(item.purchasePrice) } : {}),
    'Sale price (BDT)': toAmount(item.price),
    Discount: formatDiscountLabel(item.discountType, item.discountValue),
    Status: item.isActive ? 'Published' : 'Draft',
  }));
}

function csvCell(value: string | number): string {
  let text = String(value);
  // A leading = + - @ makes spreadsheet apps evaluate the cell as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: ProductExportRow[]): string {
  const [first] = rows;
  if (!first) return '';
  const headers = Object.keys(first);
  const lines = [headers.map(csvCell).join(',')];
  for (const row of rows) lines.push(headers.map((h) => csvCell(row[h] ?? '')).join(','));
  return lines.join('\r\n');
}
