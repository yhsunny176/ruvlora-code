import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildProductImportPlan,
  PRODUCT_CSV_COLUMNS,
  PRODUCT_CSV_TEMPLATE_PATH,
  buildTemplateCsv,
  parseCsv,
} from '@/lib/product-csv-import';

const BRANDS = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'Lattafa', slug: 'lattafa' },
  { id: '22222222-2222-4222-8222-222222222222', name: 'French Avenue', slug: 'french-avenue' },
];

/** Builds a CSV from header names and row objects (unset cells stay empty). */
function csv(rows: Array<Record<string, string>>, headers: string[] = [...PRODUCT_CSV_COLUMNS]) {
  const escape = (value: string) =>
    /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h] ?? '')).join(',')),
  ].join('\r\n');
}

const KHAMRAH = {
  product_name: 'Khamrah Qahwa',
  brand: 'lattafa',
  concentration: 'EDP',
  gender: 'unisex',
  scent_family: 'Gourmand',
  longevity: 'long_lasting',
  seasons: 'Fall|Winter',
  occasions: 'Evening / Formal',
  short_description: 'Coffee, praline and cinnamon over warm vanilla.',
  description: 'First paragraph.\n\nSecond paragraph.',
  highlights: '100% authentic|Long lasting',
  tags: 'coffee|gourmand',
  top_notes: 'Cinnamon|Cardamom',
  heart_notes: 'Coffee',
  base_notes: 'Vanilla|Tonka',
  base_purchase_price: '3200',
  base_selling_price: '4500',
  meta_title: 'Lattafa Khamrah Qahwa',
  meta_description: 'Buy Lattafa Khamrah Qahwa in Bangladesh.',
  variant_type: 'full_presentation',
  variant_sku: 'LAT-KQ-100',
  volume_ml: '100',
  variant_purchase_price: '3200',
  variant_selling_price: '4500',
  stock_quantity: '12',
};

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, newlines in cells, CRLF and a BOM', () => {
    const text =
      String.fromCharCode(0xfeff) + 'a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n1,2,3\r\n';
    expect(parseCsv(text)).toEqual([
      ['a', 'b', 'c'],
      ['x, y', 'say "hi"', 'line1\nline2'],
      ['1', '2', '3'],
    ]);
  });

  it('reads semicolon-separated files (Excel in some regions)', () => {
    expect(parseCsv('a;b\n1;"2;3"')).toEqual([
      ['a', 'b'],
      ['1', '2;3'],
    ]);
  });

  it('drops fully blank lines', () => {
    expect(parseCsv('a,b\n\n1,2\n,\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('example CSV template', () => {
  const templateText = () =>
    readFileSync(
      path.resolve(import.meta.dirname, '../public', PRODUCT_CSV_TEMPLATE_PATH.slice(1)),
      'utf8',
    );

  it('has the importer columns and one filled example row', () => {
    const [header, ...rows] = parseCsv(templateText());
    expect(header).toEqual([...PRODUCT_CSV_COLUMNS]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveLength(PRODUCT_CSV_COLUMNS.length);
    expect(rows[0]!.every((cell) => cell.trim() !== '')).toBe(true);
  });

  it('matches the example row the importer knows about', () => {
    expect(templateText().trim()).toBe(buildTemplateCsv().trim());
  });

  it('example row is valid, but is skipped when the template is uploaded unchanged', () => {
    const asIs = buildProductImportPlan(templateText(), BRANDS);
    expect(asIs.products).toEqual([]);
    expect(asIs.issues).toEqual([]);
    expect(asIs.exampleRowsSkipped).toBe(1);
    expect(asIs.fatal).toBeNull();

    // Same row with its own SKU is a real, valid product.
    const edited = templateText().replace(/EXAMPLE-100/g, 'LAT-KQ-100');
    const plan = buildProductImportPlan(edited, BRANDS);
    expect(plan.issues).toEqual([]);
    expect(plan.products).toHaveLength(1);
  });

  it('has no image column (images are added in the editor)', () => {
    expect(PRODUCT_CSV_COLUMNS.some((c) => c.includes('image'))).toBe(false);
  });
});

describe('buildProductImportPlan', () => {
  it('builds a draft payload from one row', () => {
    const plan = buildProductImportPlan(csv([KHAMRAH]), BRANDS);

    expect(plan.issues).toEqual([]);
    expect(plan.products).toHaveLength(1);
    const { payload, rows } = plan.products[0]!;
    expect(rows).toEqual([2]);
    expect(payload).toMatchObject({
      saveMode: 'draft',
      name: 'Khamrah Qahwa',
      brandId: BRANDS[0]!.id,
      concentration: 'EDP',
      scentFamily: 'Gourmand',
      longevity: 'long_lasting',
      seasons: ['Fall', 'Winter'],
      occasions: ['Evening / Formal'],
      features: ['100% authentic', 'Long lasting'],
      tags: ['coffee', 'gourmand'],
      basePurchasePrice: 3200,
      basePrice: 4500,
    });
    expect(payload.slug).toBeUndefined();
    expect(payload.notes).toEqual([
      { name: 'Cinnamon', noteType: 'top' },
      { name: 'Cardamom', noteType: 'top' },
      { name: 'Coffee', noteType: 'heart' },
      { name: 'Vanilla', noteType: 'base' },
      { name: 'Tonka', noteType: 'base' },
    ]);
    expect(payload.descriptionJson).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'First paragraph.' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Second paragraph.' }] },
      ],
    });
    expect(payload.variants).toEqual([
      expect.objectContaining({
        variantType: 'full_presentation',
        sku: 'LAT-KQ-100',
        volumeMl: 100,
        purchasePrice: 3200,
        price: 4500,
        stockQuantity: 12,
        isMain: true,
      }),
    ]);
  });

  it('groups rows with the same product into one product with several variants', () => {
    const plan = buildProductImportPlan(
      csv([
        KHAMRAH,
        {
          product_name: 'Khamrah Qahwa',
          variant_type: 'decant',
          variant_sku: 'LAT-KQ-10',
          volume_ml: '10',
          variant_selling_price: '650',
          stock_quantity: '30',
          is_main_variant: 'yes',
        },
      ]),
      BRANDS,
    );

    expect(plan.issues).toEqual([]);
    expect(plan.products).toHaveLength(1);
    expect(plan.products[0]!.rows).toEqual([2, 3]);
    expect(plan.products[0]!.payload.variants?.map((v) => [v.sku, v.isMain])).toEqual([
      ['LAT-KQ-100', false],
      ['LAT-KQ-10', true],
    ]);
    expect(plan.variantCount).toBe(2);
  });

  it('accepts friendly spellings for enums and yes/no flags', () => {
    const plan = buildProductImportPlan(
      csv([
        {
          ...KHAMRAH,
          brand: 'FRENCH AVENUE',
          concentration: 'edp',
          gender: 'Men',
          scent_family: 'gourmand',
          longevity: 'Long Lasting',
          seasons: 'winter | all-season',
          variant_type: 'Tester',
          is_featured: 'Yes',
          is_new_arrival: '0',
        },
      ]),
      BRANDS,
    );

    expect(plan.issues).toEqual([]);
    expect(plan.products[0]!.payload).toMatchObject({
      brandId: BRANDS[1]!.id,
      concentration: 'EDP',
      gender: 'male',
      longevity: 'long_lasting',
      seasons: ['Winter', 'All-Season'],
      isFeatured: true,
      isNewArrival: false,
    });
    expect(plan.products[0]!.payload.variants?.[0]?.variantType).toBe('tester_unit');
  });

  it('reports bad values with the spreadsheet row and skips that product', () => {
    const plan = buildProductImportPlan(
      csv([
        { ...KHAMRAH, brand: 'Unknown House', volume_ml: 'abc', seasons: 'Monsoon' },
        { ...KHAMRAH, product_name: 'Second One', variant_sku: 'SEC-100' },
      ]),
      BRANDS,
    );

    expect(plan.products.map((p) => p.payload.name)).toEqual(['Second One']);
    const messages = plan.issues.filter((i) => i.row === 2).map((i) => i.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Brand "Unknown House" not found'),
        expect.stringContaining('volume_ml'),
        expect.stringContaining('Monsoon'),
      ]),
    );
    expect(plan.issues.every((i) => i.product === 'Khamrah Qahwa')).toBe(true);
  });

  it('reports one problem per bad cell, not a second schema error for it', () => {
    const plan = buildProductImportPlan(csv([{ ...KHAMRAH, volume_ml: 'ten' }]), BRANDS);
    expect(plan.issues.map((i) => i.message)).toEqual([
      'volume_ml: "ten" is not a valid whole number',
    ]);
  });

  it('flags a SKU used twice in the file', () => {
    const plan = buildProductImportPlan(
      csv([KHAMRAH, { ...KHAMRAH, product_name: 'Another', slug: 'another' }]),
      BRANDS,
    );
    expect(plan.issues).toEqual([
      expect.objectContaining({ row: 3, message: expect.stringContaining('LAT-KQ-100') }),
    ]);
    expect(plan.products).toHaveLength(1);
  });

  it('requires a product name and a variant SKU when variant details are given', () => {
    const plan = buildProductImportPlan(
      csv([{ brand: 'lattafa' }, { product_name: 'No Sku', volume_ml: '100' }]),
      BRANDS,
    );
    expect(plan.issues.map((i) => i.message)).toEqual([
      'product_name is required',
      'variant_sku is required when a row has variant details',
    ]);
  });

  it('fails the whole file when the product_name column is missing', () => {
    const plan = buildProductImportPlan('name,brand\nX,lattafa', BRANDS);
    expect(plan.fatal).toMatch(/product_name/);
    expect(plan.products).toEqual([]);
  });

  it('lists unknown columns so typos are visible', () => {
    const plan = buildProductImportPlan(
      csv([KHAMRAH], [...PRODUCT_CSV_COLUMNS, 'image_url']),
      BRANDS,
    );
    expect(plan.unknownColumns).toEqual(['image_url']);
    expect(plan.products).toHaveLength(1);
  });

  it('reports an empty file', () => {
    expect(buildProductImportPlan(PRODUCT_CSV_COLUMNS.join(','), BRANDS).fatal).toMatch(
      /no product rows/i,
    );
  });
});
