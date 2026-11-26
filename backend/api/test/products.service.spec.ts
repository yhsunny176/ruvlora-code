import { ProductsService } from '../src/modules/catalog/products.service';
import { db } from '../src/database';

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

  it('should format pagination and limits correctly', async () => {
    const mockProducts = [
      {
        id: 'prod-1',
        name: 'Sauvage Eau de Parfum',
        slug: 'sauvage-edp',
        concentration: 'EDP',
        gender: 'male',
        basePrice: '14500.00',
        isFeatured: true,
        brandId: 'brand-1',
        brandName: 'Dior',
        brandSlug: 'dior',
        createdAt: new Date(),
      },
    ];

    const mockSelectChain: any = {
      from: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      offset: jest.fn().mockResolvedValue(mockProducts),
    };

    (db.select as jest.Mock).mockReturnValue(mockSelectChain);

    // Mock count query
    mockSelectChain.where
      .mockReturnValueOnce(mockSelectChain)
      .mockResolvedValueOnce([{ count: 1 }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.listProducts({ page: 1, limit: 10 });
    expect(result).toHaveProperty('data');
    expect(result).toHaveProperty('meta');
    expect(result.meta.page).toBe(1);
    expect(result.meta.limit).toBe(10);
  });
});
