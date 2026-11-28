import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProductsService } from '../src/modules/catalog/products.service';
import { db } from '../src/database';
import type { ProductInformationCreate } from '@ruvlora/shared';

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
    isActive: true,
    isFeatured: true,
    isNewArrival: false,
    basePrice: 0,
    notes: [
      { noteId: '123e4567-e89b-12d3-a456-426614174010', noteType: 'top' },
      { noteId: '123e4567-e89b-12d3-a456-426614174010', noteType: 'top' },
    ],
  };

  beforeEach(() => {
    service = new ProductsService();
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

    const result = await service.createAdminProductInformation(validDto);

    expect(result.id).toBe('prod-uuid-1');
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

    const updated = await service.updateAdminProductInformation('prod-uuid-1', {
      name: 'Updated Fragrance',
      notes: [{ noteId: '123e4567-e89b-12d3-a456-426614174020', noteType: 'base' }],
    });

    expect(updated.name).toBe('Updated Fragrance');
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
});
