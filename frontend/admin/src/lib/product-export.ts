import type { AdminProductListItem } from '@/lib/admin-products-client';
import { toCsv, toProductExportRows, type ProductExportRow } from '@/lib/product-list-format';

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

export interface ExportRowsOptions {
  /** File name without extension, e.g. "ruvlora-products-2026-12-05". */
  filename: string;
  /** Heading on the PDF. */
  title: string;
  /** Excel sheet name (max 31 characters). */
  sheet: string;
  /** More Excel sheets after the main one (ignored for CSV and PDF). */
  extraSheets?: ReadonlyArray<{ name: string; rows: ProductExportRow[] }>;
}

/**
 * Downloads rows (one object per row, keys = column headers) as CSV, Excel or PDF, built in the
 * browser. Excel and PDF libraries are loaded only when used.
 */
export async function exportRows(
  rows: ProductExportRow[],
  format: ProductExportFormat,
  options: ExportRowsOptions,
): Promise<void> {
  const [first] = rows;
  if (!first) return;
  const headers = Object.keys(first);

  if (format === 'csv') {
    // BOM so Excel opens UTF-8 (brand names, ৳) correctly.
    const blob = new Blob(['﻿', toCsv(rows)], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${options.filename}.csv`);
    return;
  }

  if (format === 'xlsx') {
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(options.sheet.slice(0, 31));
    sheet.columns = headers.map((header) => ({
      header,
      key: header,
      width: Math.max(12, header.length + 2),
    }));
    sheet.addRows(rows);
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    for (const extra of options.extraSheets ?? []) {
      const [extraFirst] = extra.rows;
      if (!extraFirst) continue;
      const extraSheet = workbook.addWorksheet(extra.name.slice(0, 31));
      extraSheet.columns = Object.keys(extraFirst).map((header) => ({
        header,
        key: header,
        width: Math.max(16, header.length + 2),
      }));
      extraSheet.addRows([...extra.rows]);
      extraSheet.getRow(1).font = { bold: true };
    }
    const buffer = await workbook.xlsx.writeBuffer();
    downloadBlob(
      new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `${options.filename}.xlsx`,
    );
    return;
  }

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14);
  doc.text(options.title, 40, 40);
  autoTable(doc, {
    startY: 56,
    head: [headers],
    // jsPDF's built-in fonts have no ৳ glyph, so the PDF spells the currency out.
    body: rows.map((row) => headers.map((h) => String(row[h] ?? '').replace(/৳/g, 'Tk. '))),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [17, 24, 39] },
  });
  doc.save(`${options.filename}.pdf`);
}

/** Builds the product file in the browser. */
export async function exportProducts(
  items: AdminProductListItem[],
  format: ProductExportFormat,
): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10);
  await exportRows(toProductExportRows(items), format, {
    filename: `ruvlora-products-${stamp}`,
    title: 'Ruvlora products',
    sheet: 'Products',
  });
}
