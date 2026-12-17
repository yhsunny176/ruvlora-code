import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProductsService } from '../src/modules/catalog/products.service';
import { db } from '../src/database';
import type { ProductInformationCreate } from '@ruvlora/shared';
import * as readiness from '../src/modules/catalog/product-publish-readiness';

jest.mock('../src/database', () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    transaction: jest.fn(),
  },
}));

describe('ProductsService (Admin Product Information)', () => {
  let service: ProductsService;

  const validDto: ProductInformationCreate = {
    brandId: '123e4567-e89b-12d3-a456-426614174000',
    name: 'Liquid Brun Eau de Parfum',
    slug: 'liquid-brun-eau-de-parfum',
    concentration: 'EDP',
    gender: 'unisex',
    scentFamily: 'Gourmand',
    skuPrefix: 'FA-LIQBRUN',
    shortDescription: 'Warm bourbon vanilla, cinnamon, and praline luxury gourmand fragrance.',
    descriptionJson: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Warm vanilla scent.' }] }],
    },
    features: ['100% Authentic Sealed Bottle', 'Long-lasting winter projection'],
    tags: ['Winter', 'Gourmand'],
    seasons: ['Winter'],
    occasions: ['Evening / Formal'],
    longevity: 'long_lasting',
    sillage: 'strong',
    perfumer: 'Hamid Merati-Kashani',
    releaseYear: 2024,
    stockStatus: 'in_stock',
    isActive: false,
    isFeatured: true,
    isNewArrival: false,
    basePrice: 0,
    notes: [
      { name: 'Bergamot', noteType: 'top' },
      { name: 'bergamot', noteType: 'top' },
    ],
  };

  beforeEach(() => {
    service = new ProductsService();
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('creates product information and deduplicates notes inside a transaction', async () => {
    const slugCheckChain: any = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    const brandCheckChain: any = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([{ id: validDto.brandId }]),
    };

    (db.select as jest.Mock)
      .mockReturnValueOnce(slugCheckChain)
      .mockReturnValueOnce(brandCheckChain);

    const txInsertProductChain: any = {
      values: jest.fn().mockReturnThis(),
      returning: jest.fn().mockResolvedValue([{ id: 'prod-uuid-1' }]),
    };
    const txInsertNotesChain: any = {
      values: jest.fn().mockResolvedValue(undefined),
    };

    const mockTx = {
      insert: jest
        .fn()
        .mockReturnValueOnce(txInsertProductChain)
        .mockReturnValueOnce(txInsertNotesChain),
    };

    (db.transaction as jest.Mock).mockImplementation(async (cb) => cb(mockTx));

    const expectedHydrated = {
      id: 'prod-uuid-1',
      name: validDto.name,
      slug: validDto.slug,
      notes: [{ noteId: '123e4567-e89b-12d3-a456-426614174010', noteType: 'top' }],
      variants: [],
      images: [],
    };
    jest.spyOn(service, 'getAdminProductById').mockResolvedValue(expectedHydrated as never);
    const resolveSpy = jest
      .spyOn(service as never, 'resolveProductNotes')
      .mockResolvedValue([{ noteId: '123e4567-e89b-12d3-a456-426614174010', noteType: 'top' }]);

    const result = await service.createAdminProductInformation(validDto);

    expect(result.id).toBe('prod-uuid-1');
    expect(resolveSpy).toHaveBeenCalledWith(mockTx, validDto.notes);
    expect(txInsertNotesChain.values).toHaveBeenCalledWith([
      {
        productId: 'prod-uuid-1',
        noteId: '123e4567-e89b-12d3-a456-426614174010',
        noteType: 'top',
      },
    ]);
  });

  it('throws ConflictException when creating with an existing slug', async () => {
    const slugCheckChain: any = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([{ id: 'existing-prod' }]),
    };
    (db.select as jest.Mock).mockReturnValueOnce(slugCheckChain);

    await expect(service.createAdminProductInformation(validDto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('updates product information and replaces notes when notes are provided', async () => {
    const productCheckChain: any = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([{ id: 'prod-uuid-1', slug: validDto.slug }]),
    };
    (db.select as jest.Mock).mockReturnValueOnce(productCheckChain);

    const txUpdateChain: any = {
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockResolvedValue(undefined),
    };
    const txDeleteChain: any = {
      where: jest.fn().mockResolvedValue(undefined),
    };
    const txInsertNotesChain: any = {
      values: jest.fn().mockResolvedValue(undefined),
    };

    const mockTx = {
      update: jest.fn().mockReturnValue(txUpdateChain),
      delete: jest.fn().mockReturnValue(txDeleteChain),
      insert: jest.fn().mockReturnValue(txInsertNotesChain),
    };
    (db.transaction as jest.Mock).mockImplementation(async (cb) => cb(mockTx));

    jest
      .spyOn(service, 'getAdminProductById')
      .mockResolvedValue({ id: 'prod-uuid-1', name: 'Updated Fragrance' } as never);

    jest
      .spyOn(service as never, 'resolveProductNotes')
      .mockResolvedValue([{ noteId: '123e4567-e89b-12d3-a456-426614174020', noteType: 'base' }]);

    const updated = await service.updateAdminProductInformation('prod-uuid-1', {
      name: 'Updated Fragrance',
      notes: [{ name: 'Oud', noteType: 'base' }],
    });

    expect(updated.name).toBe('Updated Fragrance');
    // Notes are a link table, never a products column; unsent fields stay out of the write.
    const written = txUpdateChain.set.mock.calls[0][0];
    expect(written).not.toHaveProperty('notes');
    expect(written.name).toBe('Updated Fragrance');
    expect(written.slug).toBeUndefined();
    expect(mockTx.delete).toHaveBeenCalledTimes(1);
    expect(txInsertNotesChain.values).toHaveBeenCalledWith([
      {
        productId: 'prod-uuid-1',
        noteId: '123e4567-e89b-12d3-a456-426614174020',
        noteType: 'base',
      },
    ]);
  });

  it('throws NotFoundException when product does not exist in getAdminProductById', async () => {
    const emptyProductChain: any = {
      from: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    (db.select as jest.Mock).mockReturnValueOnce(emptyProductChain);

    await expect(service.getAdminProductById('missing-id')).rejects.toThrow(NotFoundException);
  });

  it('saves partial draft via saveAdminProductWorkspace without requiring variants or brand', async () => {
    const slugCheckChain: any = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    (db.select as jest.Mock).mockReturnValueOnce(slugCheckChain);

    const txInsertProductChain: any = {
      values: jest.fn().mockReturnThis(),
      returning: jest.fn().mockResolvedValue([{ id: 'draft-uuid-1' }]),
    };
    const txDeleteChain: any = {
      where: jest.fn().mockResolvedValue(undefined),
    };

    const mockTx = {
      insert: jest.fn().mockReturnValue(txInsertProductChain),
      delete: jest.fn().mockReturnValue(txDeleteChain),
    };
    (db.transaction as jest.Mock).mockImplementation(async (cb) => cb(mockTx));

    jest
      .spyOn(service, 'getAdminProductById')
      .mockResolvedValue({ id: 'draft-uuid-1', isActive: false, name: 'Draft Fragrance' } as never);

    const saved = await service.saveAdminProductWorkspace({
      saveMode: 'draft',
      name: 'Draft Fragrance',
      concentration: 'EDP',
      gender: 'unisex',
      seasons: [],
      features: [],
      tags: [],
      stockStatus: 'in_stock',
      isFeatured: false,
      isNewArrival: false,
      basePrice: 0,
      notes: [],
    });

    expect(saved.id).toBe('draft-uuid-1');
    expect(saved.isActive).toBe(false);
  });

  it('answers 409 naming the SKU when a variant SKU is taken by another product (F-30)', async () => {
    (db.select as jest.Mock).mockReturnValueOnce({
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    });
    // Drizzle wraps the pg error in `cause`.
    const clash = Object.assign(new Error('Failed query'), {
      cause: {
        code: '23505',
        constraint: 'product_variants_sku_unique',
        detail: 'Key (sku)=(A-100) already exists.',
      },
    });
    (db.transaction as jest.Mock).mockRejectedValue(clash);

    const save = service.saveAdminProductWorkspace({
      saveMode: 'draft',
      name: 'Oud A',
      variants: [{ sku: 'A-100', volumeMl: 100, price: 4500 }],
    } as never);

    await expect(save).rejects.toThrow(new ConflictException('SKU already exists: A-100'));
  });

  it('keeps other database errors as they are', async () => {
    (db.select as jest.Mock).mockReturnValueOnce({
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    });
    const boom = new Error('connection reset');
    (db.transaction as jest.Mock).mockRejectedValue(boom);

    await expect(
      service.saveAdminProductWorkspace({ saveMode: 'draft', name: 'Oud A' } as never),
    ).rejects.toBe(boom);
  });

  it('stores sillage from the workspace and leaves it untouched when omitted', async () => {
    const run = async (extra: { sillage?: 'strong' | null }) => {
      (db.select as jest.Mock).mockReturnValueOnce({
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([]),
      });
      const insertChain: any = {
        values: jest.fn().mockReturnThis(),
        returning: jest.fn().mockResolvedValue([{ id: 'p1' }]),
      };
      const mockTx = {
        insert: jest.fn().mockReturnValue(insertChain),
        delete: jest.fn().mockReturnValue({ where: jest.fn().mockResolvedValue(undefined) }),
      };
      (db.transaction as jest.Mock).mockImplementation(async (cb) => cb(mockTx));
      jest.spyOn(service, 'getAdminProductById').mockResolvedValue({ id: 'p1' } as never);
      await service.saveAdminProductWorkspace({
        saveMode: 'draft',
        name: 'Draft Fragrance',
        concentration: 'EDP',
        gender: 'unisex',
        seasons: [],
        features: [],
        tags: [],
        stockStatus: 'in_stock',
        isFeatured: false,
        isNewArrival: false,
        basePrice: 0,
        notes: [],
        ...extra,
      });
      return insertChain.values.mock.calls[0][0];
    };

    expect((await run({ sillage: 'strong' })).sillage).toBe('strong');
    expect((await run({ sillage: null })).sillage).toBeNull();
    expect(await run({})).not.toHaveProperty('sillage');
  });

  it('stores a variant note on insert and leaves it untouched when a writer omits it', async () => {
    const chain = (result: unknown): any => {
      const c: any = {};
      for (const m of ['from', 'where', 'values', 'set', 'returning', 'limit', 'orderBy']) {
        c[m] = jest.fn(() => c);
      }
      c.then = (ok: any, fail: any) => Promise.resolve(result).then(ok, fail);
      return c;
    };
    (db.select as jest.Mock).mockReturnValueOnce(chain([]));
    const mockTx = {
      insert: jest.fn(() => chain([{ id: 'p-1', sku: 'NEW-10' }])),
      select: jest.fn(() => chain([{ id: 'v-old' }])),
      update: jest.fn(() => chain(undefined)),
      delete: jest.fn(() => chain(undefined)),
    };
    (db.transaction as jest.Mock).mockImplementation(async (cb) => cb(mockTx));
    jest.spyOn(service, 'getAdminProductById').mockResolvedValue({ id: 'p-1' } as never);

    const base = { volumeMl: 50, price: 1000, stockQuantity: 1, lowStockThreshold: 5 };
    await service.saveAdminProductWorkspace({
      saveMode: 'draft',
      name: 'Note Fragrance',
      notes: [],
      variants: [
        { ...base, id: 'v-old', sku: 'OLD-50' },
        { ...base, sku: 'NEW-10', volumeMl: 10, note: 'Fresh 2026 batch' },
      ],
    } as never);

    const { productVariants } = await import('../src/database/schema');
    const variantInserts = mockTx.insert.mock.results
      .filter((_, i) => (mockTx.insert.mock.calls[i] as unknown[])[0] === productVariants)
      .map((r) => r.value.values.mock.calls[0][0]);
    expect(variantInserts).toEqual([expect.objectContaining({ note: 'Fresh 2026 batch' })]);

    const variantUpdate = mockTx.update.mock.results.find(
      (_, i) => (mockTx.update.mock.calls[i] as unknown[])[0] === productVariants,
    );
    expect(variantUpdate?.value.set.mock.calls[0][0].note).toBeUndefined();
  });

  it('sets stock only on new variants; existing stock changes go through inventory (F-21)', async () => {
    const chain = (result: unknown): any => {
      const c: any = {};
      for (const m of ['from', 'where', 'values', 'set', 'returning', 'limit', 'orderBy']) {
        c[m] = jest.fn(() => c);
      }
      c.then = (ok: any, fail: any) => Promise.resolve(result).then(ok, fail);
      return c;
    };
    (db.select as jest.Mock).mockReturnValueOnce(chain([]));
    const mockTx = {
      insert: jest.fn(() => chain([{ id: 'p-1', sku: 'NEW-10' }])),
      select: jest.fn(() => chain([{ id: 'v-old' }])),
      update: jest.fn(() => chain(undefined)),
      delete: jest.fn(() => chain(undefined)),
    };
    (db.transaction as jest.Mock).mockImplementation(async (cb) => cb(mockTx));
    jest.spyOn(service, 'getAdminProductById').mockResolvedValue({ id: 'p-1' } as never);

    const base = { volumeMl: 50, price: 1000, lowStockThreshold: 5 };
    await service.saveAdminProductWorkspace({
      saveMode: 'draft',
      name: 'Stock Fragrance',
      notes: [],
      variants: [
        { ...base, id: 'v-old', sku: 'OLD-50', stockQuantity: 9 },
        { ...base, sku: 'NEW-10', volumeMl: 10, stockQuantity: 4 },
      ],
    } as never);

    const { productVariants } = await import('../src/database/schema');
    const variantInserts = mockTx.insert.mock.results
      .filter((_, i) => (mockTx.insert.mock.calls[i] as unknown[])[0] === productVariants)
      .map((r) => r.value.values.mock.calls[0][0]);
    expect(variantInserts).toEqual([expect.objectContaining({ stockQuantity: 4 })]);

    const variantUpdate = mockTx.update.mock.results.find(
      (_, i) => (mockTx.update.mock.calls[i] as unknown[])[0] === productVariants,
    );
    expect(variantUpdate?.value.set.mock.calls[0][0].stockQuantity).toBeUndefined();
  });

  describe('resolveProductNotes (comma-entered note names)', () => {
    const resolve = (executor: unknown, notes: unknown) =>
      (
        service as unknown as {
          resolveProductNotes: (e: unknown, n: unknown) => Promise<unknown[]>;
        }
      ).resolveProductNotes(executor, notes);

    it('creates missing notes, reuses existing ones, and de-duplicates per tier', async () => {
      const selectRows = [
        [{ id: 'id-rose', slug: 'rose' }],
        [
          { id: 'id-rose', slug: 'rose' },
          { id: 'id-oud', slug: 'oud' },
        ],
      ];
      const executor: any = {
        select: jest.fn(() => ({
          from: () => ({ where: () => Promise.resolve(selectRows.shift()) }),
        })),
        insert: jest.fn(() => ({
          values: jest.fn(() => ({ onConflictDoNothing: () => Promise.resolve() })),
        })),
      };

      const result = await resolve(executor, [
        { name: 'Rose', noteType: 'heart' },
        { name: ' rose ', noteType: 'heart' },
        { name: 'Oud', noteType: 'base' },
        { name: 'Rose', noteType: 'top' },
      ]);

      expect(executor.insert).toHaveBeenCalledTimes(1);
      expect(result).toEqual([
        { noteId: 'id-rose', noteType: 'heart' },
        { noteId: 'id-oud', noteType: 'base' },
        { noteId: 'id-rose', noteType: 'top' },
      ]);
    });

    it('returns an empty list without touching the database when no notes are given', async () => {
      const executor: any = { select: jest.fn(), insert: jest.fn() };
      await expect(resolve(executor, [])).resolves.toEqual([]);
      expect(executor.select).not.toHaveBeenCalled();
    });
  });

  describe('bulkSetAdminProductStatus', () => {
    const mockUpdate = () => {
      const chain: any = {
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockResolvedValue(undefined),
      };
      (db.update as jest.Mock).mockReturnValue(chain);
      return chain;
    };

    it('unpublishes every selected product without readiness checks', async () => {
      const chain = mockUpdate();
      const readiness = jest.spyOn(service, 'getAdminProductById');

      const result = await service.bulkSetAdminProductStatus({ ids: ['a', 'b'], isActive: false });

      expect(readiness).not.toHaveBeenCalled();
      expect(chain.set).toHaveBeenCalledWith(expect.objectContaining({ isActive: false }));
      expect(result).toEqual({ updated: ['a', 'b'], skipped: [] });
    });

    it('publishes only products that pass the publish schema and reports the rest', async () => {
      const chain = mockUpdate();
      jest.spyOn(service, 'getAdminProductById').mockImplementation(async (id: string) => {
        if (id === 'missing') throw new NotFoundException();
        return { id, name: id === 'ready' ? 'Ready' : 'Incomplete' } as never;
      });
      jest
        .spyOn(readiness, 'getPublishBlockers')
        .mockImplementation((record: any) =>
          record.name === 'Ready' ? [] : ['Brand is required'],
        );

      const result = await service.bulkSetAdminProductStatus({
        ids: ['ready', 'incomplete', 'missing'],
        isActive: true,
      });

      expect(result.updated).toEqual(['ready']);
      expect(result.skipped).toEqual([
        { id: 'incomplete', name: 'Incomplete', reasons: ['Brand is required'] },
        { id: 'missing', name: null, reasons: ['Product not found'] },
      ]);
      expect(chain.set).toHaveBeenCalledTimes(1);
    });

    it('does not touch the database when nothing is publishable', async () => {
      mockUpdate();
      jest.spyOn(service, 'getAdminProductById').mockResolvedValue({ name: 'X' } as never);
      jest.spyOn(readiness, 'getPublishBlockers').mockReturnValue(['Brand is required']);

      const result = await service.bulkSetAdminProductStatus({ ids: ['x'], isActive: true });

      expect(result.updated).toEqual([]);
      expect(db.update).not.toHaveBeenCalled();
    });
  });
});

describe('ProductsService: PATCH/POST cannot put an incomplete product live', () => {
  let service: ProductsService;

  const productRow = (isActive: boolean): any => ({
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue([{ id: 'prod-uuid-1', slug: 'p', isActive }]),
  });

  beforeEach(() => {
    service = new ProductsService();
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('refuses to publish a draft that fails the publish check, and writes nothing', async () => {
    (db.select as jest.Mock).mockReturnValueOnce(productRow(false));
    jest
      .spyOn(service, 'getAdminProductById')
      .mockResolvedValue({ id: 'prod-uuid-1', name: 'Draft', notes: [] } as never);
    const blockers = jest
      .spyOn(readiness, 'getPublishBlockers')
      .mockReturnValue(['Add at least one variant']);

    await expect(
      service.updateAdminProductInformation('prod-uuid-1', { isActive: true, name: 'Renamed' }),
    ).rejects.toMatchObject({
      status: 400,
      response: { reasons: ['Add at least one variant'] },
    });
    // The check sees the PATCH merged over the stored product.
    expect(blockers).toHaveBeenCalledWith(expect.objectContaining({ name: 'Renamed' }));
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it('publishes a draft that passes the publish check', async () => {
    (db.select as jest.Mock).mockReturnValueOnce(productRow(false));
    jest
      .spyOn(service, 'getAdminProductById')
      .mockResolvedValue({ id: 'prod-uuid-1', notes: [] } as never);
    jest.spyOn(readiness, 'getPublishBlockers').mockReturnValue([]);
    const txUpdate: any = { set: jest.fn().mockReturnThis(), where: jest.fn() };
    (db.transaction as jest.Mock).mockImplementation(async (cb) =>
      cb({ update: jest.fn().mockReturnValue(txUpdate) }),
    );

    await service.updateAdminProductInformation('prod-uuid-1', { isActive: true });

    expect(txUpdate.set).toHaveBeenCalledWith(expect.objectContaining({ isActive: true }));
  });

  it('skips the check when the product is already live (editing a live product stays allowed)', async () => {
    (db.select as jest.Mock).mockReturnValueOnce(productRow(true));
    jest.spyOn(service, 'getAdminProductById').mockResolvedValue({ id: 'prod-uuid-1' } as never);
    const blockers = jest.spyOn(readiness, 'getPublishBlockers');
    const txUpdate: any = { set: jest.fn().mockReturnThis(), where: jest.fn() };
    (db.transaction as jest.Mock).mockImplementation(async (cb) =>
      cb({ update: jest.fn().mockReturnValue(txUpdate) }),
    );

    await service.updateAdminProductInformation('prod-uuid-1', { isActive: true, name: 'X' });

    expect(blockers).not.toHaveBeenCalled();
  });

  it('keeps stored fields the PATCH leaves undefined when running the publish check', async () => {
    (db.select as jest.Mock).mockReturnValueOnce(productRow(false));
    jest
      .spyOn(service, 'getAdminProductById')
      .mockResolvedValue({ id: 'prod-uuid-1', name: 'Stored', notes: [] } as never);
    const blockers = jest.spyOn(readiness, 'getPublishBlockers').mockReturnValue(['x']);

    await expect(
      service.updateAdminProductInformation('prod-uuid-1', { isActive: true, name: undefined }),
    ).rejects.toMatchObject({ status: 400 });
    expect(blockers).toHaveBeenCalledWith(expect.objectContaining({ name: 'Stored' }));
  });

  it('writes an empty occasions list when the PATCH clears it with null (column is NOT NULL)', async () => {
    (db.select as jest.Mock).mockReturnValueOnce(productRow(true));
    jest.spyOn(service, 'getAdminProductById').mockResolvedValue({ id: 'prod-uuid-1' } as never);
    const txUpdate: any = { set: jest.fn().mockReturnThis(), where: jest.fn() };
    (db.transaction as jest.Mock).mockImplementation(async (cb) =>
      cb({ update: jest.fn().mockReturnValue(txUpdate) }),
    );

    await service.updateAdminProductInformation('prod-uuid-1', { occasions: null });

    expect(txUpdate.set).toHaveBeenCalledWith(expect.objectContaining({ occasions: [] }));
  });

  it('refuses to create a product live, since it has no variants or images yet', async () => {
    await expect(
      service.createAdminProductInformation({ isActive: true } as never),
    ).rejects.toMatchObject({ status: 400 });
    expect(db.select).not.toHaveBeenCalled();
  });
});
