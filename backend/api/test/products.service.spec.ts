import { ProductsService } from '../src/modules/catalog/products.service';
import { db } from '../src/database';
import { PublicProductListQuerySchema } from '@ruvlora/shared';

jest.mock('../src/database', () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
  },
}));

describe('ProductsService', () => {
  let service: ProductsService;

  beforeEach(() => {
    service = new ProductsService();
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('paginates the public list and returns public summaries', async () => {
    const mockProducts = [
      {
        id: 'prod-1',
        name: 'Sauvage Eau de Parfum',
        slug: 'sauvage-edp',
        brandName: 'Dior',
        brandSlug: 'dior',
        concentration: 'EDP',
        gender: 'male',
        scentFamily: 'Fresh',
        basePrice: '14500.00',
        isFeatured: true,
        isNewArrival: false,
        soldQuantity: 0,
        createdAt: new Date('2026-11-01T00:00:00Z'),
      },
    ];

    const listChain: any = {
      from: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      offset: jest.fn().mockResolvedValue(mockProducts),
    };
    const countChain: any = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockResolvedValue([{ count: 21 }]),
    };
    const emptyOrdered = (): any => ({
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockResolvedValue([]),
    });

    (db.select as jest.Mock)
      .mockReturnValueOnce(listChain)
      .mockReturnValueOnce(countChain)
      .mockReturnValueOnce(emptyOrdered())
      .mockReturnValueOnce(emptyOrdered());

    const result = await service.listProducts(
      PublicProductListQuerySchema.parse({ page: '3', limit: '10' }),
    );

    expect(listChain.limit).toHaveBeenCalledWith(10);
    expect(listChain.offset).toHaveBeenCalledWith(20);
    expect(result.meta).toEqual({ page: 3, limit: 10, total: 21, totalPages: 3 });
    expect(result.data[0]).toMatchObject({
      slug: 'sauvage-edp',
      price: 14500,
      stockState: 'out_of_stock',
      brand: { name: 'Dior', slug: 'dior' },
    });
  });
});
