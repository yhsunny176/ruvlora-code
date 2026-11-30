import {
  FragranceConcentrationEnum,
  GenderEnum,
  LongevityEnum,
  OccasionEnum,
  ProductDiscountTypeEnum,
  ProductVariantTypeEnum,
  ProductWorkspaceDraftSchema,
  ScentFamilyEnum,
  SeasonEnum,
  StockStatusEnum,
  type NoteTier,
  type ProductWorkspaceDraft,
} from '@ruvlora/shared';
import { slugifyText } from './admin-products-client';

/** Served from `public/`; the file holds this header row only. */
export const PRODUCT_CSV_TEMPLATE_PATH = '/templates/ruvlora-product-import-template.csv';

/** Separator for multi-value cells (seasons, tags, notes, ...). */
export const LIST_SEPARATOR = '|';

/**
 * Template columns, in order. One row per variant: rows with the same product (same `slug`,
 * or the same name when slug is blank) become one product. Images are not imported; they are
 * added in the product editor afterwards.
 */
export const PRODUCT_CSV_COLUMNS = [
  'product_name',
  'slug',
  'brand',
  'concentration',
  'gender',
  'scent_family',
  'longevity',
  'seasons',
  'occasions',
  'sku_prefix',
  'short_description',
  'description',
  'highlights',
  'tags',
  'top_notes',
  'heart_notes',
  'base_notes',
  'stock_status',
  'is_featured',
  'is_new_arrival',
  'base_purchase_price',
  'base_selling_price',
  'discount_type',
  'discount_value',
  'meta_title',
  'meta_description',
  'variant_type',
  'variant_name',
  'variant_sku',
  'volume_ml',
  'variant_purchase_price',
  'variant_selling_price',
  'variant_discount_type',
  'variant_discount_value',
  'stock_quantity',
  'low_stock_threshold',
  'is_main_variant',
] as const;

export type ProductCsvColumn = (typeof PRODUCT_CSV_COLUMNS)[number];

/** SKU of the template's example row; rows with it are never imported. */
export const EXAMPLE_ROW_SKU = 'EXAMPLE-100';

/** The filled example row in the downloadable template (shows the expected format). */
export const PRODUCT_CSV_EXAMPLE_ROW: Record<ProductCsvColumn, string> = {
  product_name: 'Example Perfume EDP',
  slug: 'example-perfume-edp',
  brand: 'Lattafa',
  concentration: 'EDP',
  gender: 'unisex',
  scent_family: 'Gourmand',
  longevity: 'long_lasting',
  seasons: 'Fall|Winter',
  occasions: 'Evening / Formal|Date Night',
  sku_prefix: 'EXAMPLE',
  short_description: 'Warm coffee, cinnamon and vanilla. Replace this row with your own products.',
  description: 'A rich gourmand fragrance that opens with coffee and settles into soft vanilla.',
  highlights: '100% authentic|Long lasting',
  tags: 'coffee|gourmand|winter',
  top_notes: 'Cinnamon|Cardamom',
  heart_notes: 'Coffee|Praline',
  base_notes: 'Vanilla|Tonka Bean',
  stock_status: 'in_stock',
  is_featured: 'no',
  is_new_arrival: 'yes',
  base_purchase_price: '3200',
  base_selling_price: '4500',
  discount_type: 'percentage',
  discount_value: '10',
  meta_title: 'Example Perfume EDP | Ruvlora',
  meta_description: 'Buy Example Perfume EDP in Bangladesh with Cash on Delivery.',
  variant_type: 'full_presentation',
  variant_name: '100ml Bottle',
  variant_sku: EXAMPLE_ROW_SKU,
  volume_ml: '100',
  variant_purchase_price: '3200',
  variant_selling_price: '4500',
  variant_discount_type: 'percentage',
  variant_discount_value: '10',
  stock_quantity: '12',
  low_stock_threshold: '5',
  is_main_variant: 'yes',
};

const CRLF = '\r\n';

const csvCell = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

/** Contents of `public/templates/ruvlora-product-import-template.csv` (header + example row). */
export function buildTemplateCsv(): string {
  const header = PRODUCT_CSV_COLUMNS.join(',');
  const example = PRODUCT_CSV_COLUMNS.map((c) => csvCell(PRODUCT_CSV_EXAMPLE_ROW[c])).join(',');
  return [header, example, ''].join(CRLF);
}

const VARIANT_COLUMNS: readonly ProductCsvColumn[] = [
  'variant_type',
  'variant_name',
  'variant_sku',
  'volume_ml',
  'variant_purchase_price',
  'variant_selling_price',
  'variant_discount_type',
  'variant_discount_value',
  'stock_quantity',
  'low_stock_threshold',
  'is_main_variant',
];

/** Columns shown in the upload dialog's guide, with what each accepts. */
export const PRODUCT_CSV_COLUMN_GUIDE: ReadonlyArray<{ column: ProductCsvColumn; help: string }> = [
  { column: 'product_name', help: 'Required. Rows with the same name (or slug) are one product.' },
  { column: 'slug', help: 'Optional, lowercase-with-dashes. Made from the name when blank.' },
  { column: 'brand', help: 'Brand name or slug. The brand must already exist.' },
  { column: 'concentration', help: FragranceConcentrationEnum.options.join(', ') },
  { column: 'gender', help: 'unisex, male (men), female (women)' },
  { column: 'scent_family', help: ScentFamilyEnum.options.join(', ') },
  { column: 'longevity', help: LongevityEnum.options.join(', ') },
  { column: 'seasons', help: `${SeasonEnum.options.join(', ')}. Separate several with |` },
  { column: 'occasions', help: `${OccasionEnum.options.join(', ')}. Separate with |` },
  { column: 'description', help: 'Plain text. A blank line starts a new paragraph.' },
  { column: 'highlights', help: 'Feature highlights, separated with |' },
  { column: 'tags', help: 'Up to 10, separated with |' },
  { column: 'top_notes', help: 'Note names separated with | (same for heart_notes, base_notes)' },
  { column: 'stock_status', help: StockStatusEnum.options.join(', ') },
  { column: 'is_featured', help: 'yes / no (same for is_new_arrival, is_main_variant)' },
  { column: 'discount_type', help: 'percentage or flat, with discount_value' },
  { column: 'variant_type', help: 'full_presentation (full), tester_unit (tester), decant' },
  { column: 'variant_sku', help: 'Required for a variant row. Must be unique.' },
  { column: 'volume_ml', help: 'Whole number, e.g. 100' },
  { column: 'variant_selling_price', help: 'BDT, e.g. 4500' },
];

export interface ImportBrand {
  id: string;
  name: string;
  slug: string;
}

export interface ImportIssue {
  /** Spreadsheet row number (the header is row 1). */
  row: number;
  product: string;
  message: string;
}

export interface ImportProduct {
  rows: number[];
  payload: ProductWorkspaceDraft;
}

export interface ProductImportPlan {
  /** Set when the file cannot be read at all; nothing is imported. */
  fatal: string | null;
  products: ImportProduct[];
  issues: ImportIssue[];
  variantCount: number;
  totalProducts: number;
  unknownColumns: string[];
  /** Template example rows (SKU EXAMPLE-100) that were left in the file and skipped. */
  exampleRowsSkipped: number;
}

// ---------------------------------------------------------------------------
// CSV parsing (RFC 4180: quoted cells, "" escapes, newlines inside quotes)
// ---------------------------------------------------------------------------

function detectDelimiter(text: string): ',' | ';' {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const commas = firstLine.split(',').length;
  const semicolons = firstLine.split(';').length;
  return semicolons > commas ? ';' : ',';
}

/** Byte-order mark Excel adds to "CSV UTF-8" files. */
const BOM = String.fromCharCode(0xfeff);

export function parseCsv(input: string): string[][] {
  const text = input.startsWith(BOM) ? input.slice(1) : input;
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const endRow = (): void => {
    row.push(cell);
    if (row.some((value) => value.trim() !== '')) rows.push(row);
    row = [];
    cell = '';
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      endRow();
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) endRow();
  return rows;
}

// ---------------------------------------------------------------------------
// Cell readers
// ---------------------------------------------------------------------------

const squash = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const ALIASES: Record<string, Record<string, string>> = {
  gender: { men: 'male', man: 'male', m: 'male', women: 'female', woman: 'female', f: 'female' },
  variant_type: {
    full: 'full_presentation',
    fullbottle: 'full_presentation',
    bottle: 'full_presentation',
    tester: 'tester_unit',
  },
};

type Row = Partial<Record<ProductCsvColumn, string>>;

class RowReader {
  readonly errors: string[] = [];

  constructor(private readonly row: Row) {}

  text(column: ProductCsvColumn): string | undefined {
    const value = this.row[column]?.trim();
    return value ? value : undefined;
  }

  list(column: ProductCsvColumn): string[] {
    return (this.text(column) ?? '')
      .split(LIST_SEPARATOR)
      .map((entry) => entry.trim())
      .filter(Boolean);
  }

  enumValue<T extends string>(column: ProductCsvColumn, options: readonly T[]): T | undefined {
    const raw = this.text(column);
    return raw === undefined ? undefined : this.matchEnum(column, raw, options);
  }

  enumList<T extends string>(column: ProductCsvColumn, options: readonly T[]): T[] {
    return this.list(column)
      .map((raw) => this.matchEnum(column, raw, options))
      .filter((value): value is T => value !== undefined);
  }

  number(column: ProductCsvColumn, { integer = false } = {}): number | undefined {
    const raw = this.text(column);
    if (raw === undefined) return undefined;
    const value = Number(raw.replace(/[,\s৳]|tk|bdt/gi, ''));
    if (!Number.isFinite(value) || value < 0 || (integer && !Number.isInteger(value))) {
      this.errors.push(`${column}: "${raw}" is not a valid ${integer ? 'whole number' : 'number'}`);
      return undefined;
    }
    return value;
  }

  flag(column: ProductCsvColumn): boolean | undefined {
    const raw = this.text(column);
    if (raw === undefined) return undefined;
    const key = raw.toLowerCase();
    if (['yes', 'y', 'true', '1'].includes(key)) return true;
    if (['no', 'n', 'false', '0'].includes(key)) return false;
    this.errors.push(`${column}: "${raw}" should be yes or no`);
    return undefined;
  }

  private matchEnum<T extends string>(
    column: ProductCsvColumn,
    raw: string,
    options: readonly T[],
  ): T | undefined {
    const key = squash(raw);
    const alias = ALIASES[column]?.[key];
    const match = options.find((option) => squash(option) === key || option === alias);
    if (!match) this.errors.push(`${column}: "${raw}" is not one of ${options.join(', ')}`);
    return match;
  }
}

function toTiptapDoc(text: string | undefined): Record<string, unknown> | undefined {
  if (!text) return undefined;
  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.replace(/\s*\r?\n\s*/g, ' ').trim())
    .filter(Boolean);
  return {
    type: 'doc',
    content: paragraphs.map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: p }] })),
  };
}

/** Merges a product's rows so each product column takes its first non-empty value. */
function mergeProductRows(rows: Row[]): Row {
  const merged: Row = {};
  for (const column of PRODUCT_CSV_COLUMNS) {
    if (VARIANT_COLUMNS.includes(column)) continue;
    const value = rows.map((r) => r[column]?.trim()).find(Boolean);
    if (value) merged[column] = value;
  }
  return merged;
}

const FIELD_COLUMNS: Record<string, string> = {
  name: 'product_name',
  brandId: 'brand',
  scentFamily: 'scent_family',
  skuPrefix: 'sku_prefix',
  shortDescription: 'short_description',
  features: 'highlights',
  notes: 'notes',
  stockStatus: 'stock_status',
  basePurchasePrice: 'base_purchase_price',
  basePrice: 'base_selling_price',
  discountType: 'discount_type',
  discountValue: 'discount_value',
  metaTitle: 'meta_title',
  metaDescription: 'meta_description',
  sku: 'variant_sku',
  volumeMl: 'volume_ml',
  price: 'variant_selling_price',
  purchasePrice: 'variant_purchase_price',
};

// ---------------------------------------------------------------------------
// Plan
// ---------------------------------------------------------------------------

interface Group {
  name: string;
  rows: Array<{ line: number; row: Row }>;
}

const emptyPlan = (fatal: string | null): ProductImportPlan => ({
  fatal,
  products: [],
  issues: [],
  variantCount: 0,
  totalProducts: 0,
  unknownColumns: [],
  exampleRowsSkipped: 0,
});

/**
 * Turns CSV text into draft payloads for `POST /admin/products/bulk-import`. A product with
 * any issue is left out of `products` and its issues are listed with spreadsheet row numbers.
 */
export function buildProductImportPlan(
  text: string,
  brands: readonly ImportBrand[],
): ProductImportPlan {
  const [header, ...body] = parseCsv(text);
  const columns = (header ?? []).map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  if (!columns.includes('product_name')) {
    return emptyPlan(
      'The file has no product_name column. Download the example CSV and keep its header row.',
    );
  }
  if (body.length === 0) return emptyPlan('The file has no product rows under the header.');

  const known = new Set<string>(PRODUCT_CSV_COLUMNS);
  const unknownColumns = columns.filter((c) => c && !known.has(c));
  const issues: ImportIssue[] = [];
  const groups = new Map<string, Group>();
  let exampleRowsSkipped = 0;

  body.forEach((cells, index) => {
    const line = index + 2;
    const row: Row = {};
    columns.forEach((column, i) => {
      if (known.has(column)) row[column as ProductCsvColumn] = cells[i] ?? '';
    });
    if (row.variant_sku?.trim().toUpperCase() === EXAMPLE_ROW_SKU) {
      exampleRowsSkipped += 1;
      return;
    }
    const name = row.product_name?.trim() ?? '';
    if (!name) {
      issues.push({ row: line, product: '(no name)', message: 'product_name is required' });
      return;
    }
    const key = row.slug?.trim().toLowerCase() || slugifyText(name) || name.toLowerCase();
    const group = groups.get(key) ?? { name, rows: [] };
    group.rows.push({ line, row });
    groups.set(key, group);
  });

  const brandByKey = new Map<string, ImportBrand>();
  for (const brand of brands) {
    brandByKey.set(brand.slug.toLowerCase(), brand);
    brandByKey.set(brand.name.trim().toLowerCase(), brand);
  }

  const products: ImportProduct[] = [];
  const skuOwner = new Map<string, string>();
  let variantCount = 0;

  for (const group of groups.values()) {
    const firstLine = group.rows[0]!.line;
    const groupIssues: ImportIssue[] = [];
    const report = (row: number, message: string): void => {
      groupIssues.push({ row, product: group.name, message });
    };

    const product = new RowReader(mergeProductRows(group.rows.map((r) => r.row)));

    const brandText = product.text('brand');
    const brand = brandText ? brandByKey.get(brandText.toLowerCase()) : undefined;
    if (brandText && !brand) {
      report(firstLine, `Brand "${brandText}" not found. Add it in Brands first.`);
    }

    const notes = (['top', 'heart', 'base'] as const satisfies readonly NoteTier[]).flatMap(
      (tier) => product.list(`${tier}_notes`).map((name) => ({ name, noteType: tier as NoteTier })),
    );
    const discountValue = product.number('discount_value');

    const variantRows: number[] = [];
    const variants = group.rows.flatMap(({ line, row }) => {
      if (!VARIANT_COLUMNS.some((column) => row[column]?.trim())) return [];
      const v = new RowReader(row);
      const sku = v.text('variant_sku');
      if (!sku) {
        report(line, 'variant_sku is required when a row has variant details');
        return [];
      }
      const volumeMl = v.number('volume_ml', { integer: true });
      const price = v.number('variant_selling_price');
      if (v.text('volume_ml') === undefined) v.errors.push('volume_ml: required for a variant row');
      if (v.text('variant_selling_price') === undefined) {
        v.errors.push('variant_selling_price: required for a variant row');
      }
      const owner = skuOwner.get(sku.toLowerCase());
      if (owner !== undefined && owner !== group.name) {
        v.errors.push(`SKU ${sku} is already used by "${owner}" in this file`);
      }
      skuOwner.set(sku.toLowerCase(), group.name);

      const variantDiscount = v.number('variant_discount_value');
      const variant = {
        variantType:
          v.enumValue('variant_type', ProductVariantTypeEnum.options) ?? 'full_presentation',
        variantName: v.text('variant_name') ?? null,
        sku,
        volumeMl: volumeMl ?? 0,
        purchasePrice: v.number('variant_purchase_price') ?? null,
        price: price ?? 0,
        discountType:
          variantDiscount !== undefined
            ? (v.enumValue('variant_discount_type', ProductDiscountTypeEnum.options) ??
              'percentage')
            : null,
        discountValue: variantDiscount ?? null,
        stockQuantity: v.number('stock_quantity', { integer: true }) ?? 0,
        lowStockThreshold: v.number('low_stock_threshold', { integer: true }) ?? 5,
        isActive: true,
        isMain: v.flag('is_main_variant') ?? false,
      };
      v.errors.forEach((message) => report(line, message));
      variantRows.push(line);
      return [variant];
    });
    if (variants.length > 0 && !variants.some((v) => v.isMain)) variants[0]!.isMain = true;

    const draft = {
      saveMode: 'draft' as const,
      name: group.name,
      slug: product.text('slug'),
      brandId: brand?.id ?? null,
      concentration: product.enumValue('concentration', FragranceConcentrationEnum.options),
      gender: product.enumValue('gender', GenderEnum.options),
      scentFamily: product.enumValue('scent_family', ScentFamilyEnum.options) ?? null,
      longevity: product.enumValue('longevity', LongevityEnum.options) ?? null,
      seasons: product.enumList('seasons', SeasonEnum.options),
      occasions: product.enumList('occasions', OccasionEnum.options),
      skuPrefix: product.text('sku_prefix') ?? null,
      shortDescription: product.text('short_description') ?? null,
      descriptionJson: toTiptapDoc(product.text('description')),
      features: product.list('highlights'),
      tags: product.list('tags'),
      stockStatus: product.enumValue('stock_status', StockStatusEnum.options),
      isFeatured: product.flag('is_featured'),
      isNewArrival: product.flag('is_new_arrival'),
      notes,
      basePurchasePrice: product.number('base_purchase_price') ?? null,
      basePrice: product.number('base_selling_price'),
      discountType:
        discountValue !== undefined
          ? (product.enumValue('discount_type', ProductDiscountTypeEnum.options) ?? 'percentage')
          : null,
      discountValue: discountValue ?? null,
      metaTitle: product.text('meta_title') ?? null,
      metaDescription: product.text('meta_description') ?? null,
      variants,
    };
    product.errors.forEach((message) => report(firstLine, message));

    const parsed = ProductWorkspaceDraftSchema.safeParse(draft);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const [field, index, subField] = issue.path;
        const isVariant = field === 'variants' && typeof index === 'number';
        const row = isVariant ? (variantRows[index] ?? firstLine) : firstLine;
        const column = FIELD_COLUMNS[String(isVariant ? subField : field)] ?? String(field);
        // A cell that could not be read already has its own message.
        const alreadyReported = groupIssues.some(
          (existing) => existing.row === row && existing.message.startsWith(`${column}:`),
        );
        if (!alreadyReported) report(row, `${column}: ${issue.message}`);
      }
    }

    if (groupIssues.length > 0) {
      issues.push(...groupIssues);
    } else if (parsed.success) {
      products.push({ rows: group.rows.map((r) => r.line), payload: parsed.data });
      variantCount += variants.length;
    }
  }

  issues.sort((a, b) => a.row - b.row);
  return {
    fatal: null,
    products,
    issues,
    variantCount,
    totalProducts: groups.size,
    unknownColumns,
    exampleRowsSkipped,
  };
}
