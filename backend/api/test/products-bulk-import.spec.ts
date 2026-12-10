import { ConflictException, NotFoundException } from '@nestjs/common';
import { AdminProductBulkImportSchema, type ProductWorkspaceDraft } from '@ruvlora/shared';
import { ProductsService } from '../src/modules/catalog/products.service';
import { db } from '../src/database';

jest.mock('../src/database', () => ({
  db: { select: jest.fn() },
}));

const draft = (name: string, skus: string[]): ProductWorkspaceDraft =>
  AdminProductBulkImportSchema.parse({
    products: [
      {
        saveMode: 'draft',
        name,
        variants: skus.map((sku) => ({ sku, volumeMl: 100, price: 4500 })),
      },
    ],
  }).products[0] as ProductWorkspaceDraft;

/** `db.select().from().where()` resolving to the given SKU rows. */
const skuLookup = (rows: Array<{ sku: string }>) => ({
  from: jest.fn().mockReturnThis(),
  where: jest.fn().mockResolvedValue(rows),
});

describe('ProductsService.bulkImportAdminProducts', () => {
  let service: ProductsService;
  let save: jest.SpyInstance;
  let revalidate: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ProductsService();
    save = jest.spyOn(service, 'saveAdminProductWorkspace');
    revalidate = jest.spyOn(service, 'triggerRevalidation').mockResolvedValue(undefined);
  });

  it('saves each product as a draft without revalidating per product', async () => {
    (db.select as jest.Mock).mockReturnValue(skuLookup([]));
    save
      .mockResolvedValueOnce({ id: '11111111-1111-4111-8111-111111111111', name: 'A', slug: 'a' })
      .mockResolvedValueOnce({ id: '22222222-2222-4222-8222-222222222222', name: 'B', slug: 'b' });

    const result = await service.bulkImportAdminProducts({
      products: [draft('Oud A', ['A-100']), draft('Oud B', ['B-100'])],
    });

    expect(result.created.map((c) => c.index)).toEqual([0, 1]);
    expect(result.failed).toEqual([]);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[0]?.[0]).toMatchObject({ saveMode: 'draft', name: 'Oud A' });
    expect(save.mock.calls[0]?.[2]).toEqual({ revalidate: false, keepCost: false });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it('reports an existing SKU and keeps importing the rest', async () => {
    (db.select as jest.Mock)
      .mockReturnValueOnce(skuLookup([{ sku: 'A-100' }]))
      .mockReturnValueOnce(skuLookup([]));
    save.mockResolvedValueOnce({
      id: '22222222-2222-4222-8222-222222222222',
      name: 'B',
      slug: 'b',
    });

    const result = await service.bulkImportAdminProducts({
      products: [draft('Oud A', ['A-100']), draft('Oud B', ['B-100'])],
    });

    expect(result.failed).toEqual([
      { index: 0, name: 'Oud A', error: 'SKU already exists: A-100' },
    ]);
    expect(result.created).toHaveLength(1);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('rejects the same SKU twice inside one product', async () => {
    const result = await service.bulkImportAdminProducts({
      products: [draft('Oud A', ['A-100', 'a-100'])],
    });

    expect(result.failed[0]?.error).toBe('SKU used twice in this product: a-100');
    expect(save).not.toHaveBeenCalled();
  });

  it('passes client errors through and hides unexpected ones', async () => {
    (db.select as jest.Mock).mockReturnValue(skuLookup([]));
    save
      .mockRejectedValueOnce(new ConflictException('Product slug already exists: a'))
      .mockRejectedValueOnce(new NotFoundException('Brand not found: x'))
      .mockRejectedValueOnce(new Error('connection reset'));

    const result = await service.bulkImportAdminProducts({
      products: [draft('Oud A', ['A-1']), draft('Oud B', ['B-1']), draft('Oud C', ['C-1'])],
    });

    expect(result.failed.map((f) => f.error)).toEqual([
      'Product slug already exists: a',
      'Brand not found: x',
      'Could not save this product. Please try again.',
    ]);
  });
});
