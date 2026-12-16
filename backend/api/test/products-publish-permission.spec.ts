import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import {
  AdminProductBulkImportSchema,
  ProductInformationCreateSchema,
  ProductWorkspaceSaveSchema,
} from '@ruvlora/shared';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { ProductsAdminController } from '../src/modules/catalog/products-admin.controller';
import { ProductsController } from '../src/modules/catalog/products.controller';
import { ProductsService } from '../src/modules/catalog/products.service';
import { PermissionsGuard } from '../src/modules/permissions/permissions.guard';
import { PermissionsService } from '../src/modules/permissions/permissions.service';

jest.mock('../src/database', () => ({ db: {} }));

const headerAuth: CanActivate = {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.user = { id: 'admin-1', role: req.headers['x-test-role'], rawClaims: {}, scope: 'admin' };
    return true;
  },
};

const ID = '00000000-0000-4000-8000-000000000001';
const BRAND = '00000000-0000-4000-8000-000000000002';
const STAFF_KEYS = ['products.view', 'products.edit', 'products.import'];

const common = {
  name: 'Khamrah Qahwa',
  slug: 'khamrah-qahwa',
  brandId: BRAND,
  concentration: 'EDP',
  scentFamily: 'Woody',
  longevity: 'long_lasting',
  seasons: ['Winter'],
  shortDescription: 'A warm coffee and spice scent.',
  descriptionJson: { type: 'doc' },
  features: ['Warm'],
  tags: ['coffee'],
  notes: [{ name: 'Coffee', noteType: 'top' }],
};
const publish = {
  ...common,
  saveMode: 'publish',
  basePurchasePrice: 900,
  basePrice: 1500,
  metaTitle: 'Khamrah Qahwa',
  metaDescription: 'Warm coffee and spice perfume.',
  variants: [{ sku: 'KQ-100', volumeMl: 100, price: 1500 }],
  images: [{ imageUrl: 'products/kq.webp', altText: 'Khamrah Qahwa', isPrimary: true }],
};
const draft = { ...publish, saveMode: 'draft' };
const info = { ...common };

describe('products.publish gate (staff can never publish or unpublish)', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();
  const getAdminProductIsActive = jest.fn();
  const service = new Proxy({ getAdminProductIsActive } as Record<string | symbol, unknown>, {
    get: (target, p) =>
      p in target ? target[p] : p === 'then' ? undefined : jest.fn().mockResolvedValue({}),
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductsAdminController, ProductsController],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        { provide: ProductsService, useValue: service },
        { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue(headerAuth)
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  it('fixtures are valid bodies, so a 403 comes from the gate and not validation', () => {
    expect(ProductWorkspaceSaveSchema.safeParse(publish).success).toBe(true);
    expect(ProductWorkspaceSaveSchema.safeParse(draft).success).toBe(true);
    expect(ProductInformationCreateSchema.safeParse(info).success).toBe(true);
  });

  type Case = [
    name: string,
    method: 'post' | 'patch',
    path: string,
    body: object,
    liveNow: boolean | null,
  ];
  const blocked: Case[] = [
    ['bulk publish', 'patch', '/admin/products/bulk-status', { ids: [ID], isActive: true }, null],
    [
      'bulk unpublish',
      'patch',
      '/admin/products/bulk-status',
      { ids: [ID], isActive: false },
      null,
    ],
    ['publish a new product', 'post', '/admin/products/workspace', publish, null],
    ['publish a draft', 'patch', `/admin/products/${ID}/workspace`, publish, false],
    ['unpublish a live product', 'patch', `/admin/products/${ID}/workspace`, draft, true],
    ['create live (isActive defaults to true)', 'post', '/admin/products', info, null],
    ['set isActive on a draft', 'patch', `/admin/products/${ID}`, { isActive: true }, false],
    [
      'clear isActive on a live product',
      'patch',
      `/admin/products/${ID}`,
      { isActive: false },
      true,
    ],
    ['legacy create', 'post', '/catalog/products', {}, null],
  ];
  const allowed: Case[] = [
    ['save a new draft', 'post', '/admin/products/workspace', draft, null],
    ['save a draft', 'patch', `/admin/products/${ID}/workspace`, draft, false],
    ['edit a live product (stays live)', 'patch', `/admin/products/${ID}/workspace`, publish, true],
    ['create a draft', 'post', '/admin/products', { ...info, isActive: false }, null],
    ['edit fields only', 'patch', `/admin/products/${ID}`, { name: 'New name' }, true],
    ['resend isActive unchanged', 'patch', `/admin/products/${ID}`, { isActive: true }, true],
  ];
  const call = (role: string, [, method, path, body, liveNow]: Case) => {
    getAdminProductIsActive.mockResolvedValue(liveNow);
    return request(app.getHttpServer())[method](path).set('x-test-role', role).send(body);
  };

  it.each(blocked)('403 for staff: %s', async (...c) => {
    forAdmin.mockResolvedValue(STAFF_KEYS);
    const res = await call('staff', c);
    expect(res.status).toBe(403);
  });

  it.each(allowed)('allowed for staff: %s', async (...c) => {
    forAdmin.mockResolvedValue(STAFF_KEYS);
    expect((await call('staff', c)).status).toBeLessThan(300);
  });

  it.each(blocked.filter(([name]) => name !== 'legacy create'))(
    'allowed with products.publish (manager) and for the owner: %s',
    async (...c) => {
      forAdmin.mockResolvedValue([...STAFF_KEYS, 'products.publish']);
      expect((await call('manager', c)).status).toBeLessThan(300);
      expect((await call('owner', c)).status).toBeLessThan(300);
    },
  );

  it('a missing product is left to the service (404), not reported as 403', async () => {
    forAdmin.mockResolvedValue(STAFF_KEYS);
    const res = await call('staff', [
      'missing',
      'patch',
      `/admin/products/${ID}/workspace`,
      publish,
      null,
    ]);
    expect(res.status).not.toBe(403);
  });

  it('CSV import only takes drafts, so it can never publish', () => {
    expect(AdminProductBulkImportSchema.safeParse({ products: [publish] }).success).toBe(false);
    expect(AdminProductBulkImportSchema.safeParse({ products: [draft] }).success).toBe(true);
  });
});
