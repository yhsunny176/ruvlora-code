import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { ProductsAdminController } from '../src/modules/catalog/products-admin.controller';
import { ProductsService, withoutCost } from '../src/modules/catalog/products.service';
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
const product = {
  id: ID,
  name: 'Oud',
  basePurchasePrice: '900.00',
  basePrice: '1500.00',
  descriptionJson: { type: 'doc' },
  createdAt: new Date('2026-01-01'),
  variants: [{ id: 'v1', purchasePrice: '450.00', price: '800.00' }],
};
const list = { data: [{ ...product, purchasePrice: '450.00' }], meta: { page: 1 } };

/** Every key anywhere in the JSON. */
const keysOf = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flatMap(keysOf)
    : value && typeof value === 'object'
      ? Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)])
      : [];
const COST = ['purchasePrice', 'basePurchasePrice'];
const hasCost = (body: unknown) => keysOf(body).some((k) => COST.includes(k));

describe('withoutCost', () => {
  it('drops cost keys at every depth and keeps the rest', () => {
    const out = withoutCost(list);
    expect(hasCost(out)).toBe(false);
    expect(out.data[0]?.variants[0]).toEqual({ id: 'v1', price: '800.00' });
    expect(out.data[0]?.createdAt).toBeInstanceOf(Date);
    expect(hasCost(list)).toBe(true); // input untouched
  });
});

describe('products.costPrice field gate', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();
  const service = {
    listAdminProducts: jest.fn().mockResolvedValue(list),
    getAdminProductById: jest.fn().mockResolvedValue(product),
    createAdminProductInformation: jest.fn().mockResolvedValue(product),
    updateAdminProductInformation: jest.fn().mockResolvedValue(product),
    saveAdminProductWorkspace: jest.fn().mockResolvedValue(product),
    bulkImportAdminProducts: jest.fn().mockResolvedValue({ created: [], failed: [] }),
    getAdminProductIsActive: jest.fn().mockResolvedValue(false),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductsAdminController],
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

  const withKeys = ['products.view', 'products.edit', 'products.import'];
  const draft = { name: 'Oud', saveMode: 'draft', basePurchasePrice: 1 };
  const reads: [method: 'get' | 'post' | 'patch', path: string, body?: object][] = [
    ['get', '/admin/products'],
    ['get', `/admin/products/${ID}`],
    ['post', '/admin/products/workspace', draft],
    ['patch', `/admin/products/${ID}/workspace`, draft],
  ];

  describe.each(reads)('%s %s', (method, path, body) => {
    const call = (role: string) =>
      request(app.getHttpServer())
        [method](path)
        .set('x-test-role', role)
        .send(body ?? {});

    it('hides cost from staff without products.costPrice', async () => {
      forAdmin.mockResolvedValue(withKeys);
      const res = await call('staff');
      expect(res.status).toBeLessThan(300);
      expect(hasCost(res.body)).toBe(false);
    });

    it('shows cost to staff with products.costPrice and to the owner', async () => {
      forAdmin.mockResolvedValue([...withKeys, 'products.costPrice']);
      expect(hasCost((await call('staff')).body)).toBe(true);
      expect(hasCost((await call('owner')).body)).toBe(true);
    });
  });

  it('workspace save keeps stored cost when the caller cannot see it', async () => {
    forAdmin.mockResolvedValue(withKeys);
    service.saveAdminProductWorkspace.mockClear();
    await request(app.getHttpServer())
      .patch(`/admin/products/${ID}/workspace`)
      .set('x-test-role', 'staff')
      .send(draft);
    expect(service.saveAdminProductWorkspace).toHaveBeenCalledWith(expect.anything(), ID, {
      keepCost: true,
    });

    forAdmin.mockResolvedValue([...withKeys, 'products.costPrice']);
    await request(app.getHttpServer())
      .patch(`/admin/products/${ID}/workspace`)
      .set('x-test-role', 'manager')
      .send(draft);
    expect(service.saveAdminProductWorkspace).toHaveBeenLastCalledWith(expect.anything(), ID, {
      keepCost: false,
    });
  });

  it('CSV import drops cost when the caller cannot see it', async () => {
    forAdmin.mockResolvedValue(withKeys);
    await request(app.getHttpServer())
      .post('/admin/products/bulk-import')
      .set('x-test-role', 'staff')
      .send({ products: [draft] });
    expect(service.bulkImportAdminProducts).toHaveBeenCalledWith(expect.anything(), {
      keepCost: true,
    });
  });
});
