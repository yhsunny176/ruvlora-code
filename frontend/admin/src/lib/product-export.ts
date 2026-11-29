import type { AdminProductListItem } from '@/lib/admin-products-client';
import { toCsv, toProductExportRows } from '@/lib/product-list-format';

export type ProductExportFormat = 'csv' | 'xlsx' | 'pdf';

export const EXPORT_FORMAT_LABELS: Record<ProductExportFormat, string> = {
  csv: 'CSV',
  xlsx: 'Excel',
  pdf: 'PDF',
};

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportFilename(ext: string): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `ruvlora-products-${stamp}.${ext}`;
}

/** Builds the file in the browser. Excel and PDF libraries are loaded only when used. */
export async function exportProducts(
  items: AdminProductListItem[],
  format: ProductExportFormat,
): Promise<void> {
  const rows = toProductExportRows(items);
  const [first] = rows;
  if (!first) return;
  const headers = Object.keys(first);

  if (format === 'csv') {
    // BOM so Excel opens UTF-8 (brand names, ৳) correctly.
    const blob = new Blob(['﻿', toCsv(rows)], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, exportFilename('csv'));
    return;
  }

  if (format === 'xlsx') {
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Products');
    sheet.columns = headers.map((header) => ({
      header,
      key: header,
      width: Math.max(12, header.length + 2),
    }));
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    const buffer = await workbook.xlsx.writeBuffer();
    downloadBlob(
      new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      exportFilename('xlsx'),
    );
    return;
  }

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14);
  doc.text('Ruvlora products', 40, 40);
  autoTable(doc, {
    startY: 56,
    head: [headers],
    // jsPDF's built-in fonts have no ৳ glyph, so the PDF spells the currency out.
    body: rows.map((row) => headers.map((h) => String(row[h] ?? '').replace(/৳/g, 'Tk. '))),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [17, 24, 39] },
  });
  doc.save(exportFilename('pdf'));
}
