import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { BrandsController } from '../src/modules/catalog/brands.controller';
import { BrandsService } from '../src/modules/catalog/brands.service';
import { ProductsAdminController } from '../src/modules/catalog/products-admin.controller';
import { ProductsController } from '../src/modules/catalog/products.controller';
import { ProductsService } from '../src/modules/catalog/products.service';
import { InventoryController } from '../src/modules/inventory/inventory.controller';
import { InventoryService } from '../src/modules/inventory/inventory.service';
import { PermissionsGuard } from '../src/modules/permissions/permissions.guard';
import { PermissionsService } from '../src/modules/permissions/permissions.service';

// Services are stubbed; any stray db use throws (a 500), so the real database is never hit.
jest.mock('../src/database', () => ({
  db: new Proxy(
    {},
    {
      get: () => {
        throw new Error('db is not available in this test');
      },
    },
  ),
}));

/** Stands in for token auth: the `x-test-role` header becomes the signed-in user. */
const headerAuth: CanActivate = {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.user = { id: 'admin-1', role: req.headers['x-test-role'], rawClaims: {}, scope: 'admin' };
    return true;
  },
};

// Any service method resolves; only the guards are under test. No `then`, or Nest awaits it.
// Products count as already live, so the draft/live check (products-publish-permission.spec) stays out of the way.
const anyService = () =>
  new Proxy(
    {},
    {
      get: (_, p) =>
        p === 'then'
          ? undefined
          : jest.fn().mockResolvedValue(p === 'getAdminProductIsActive' ? true : { items: [] }),
    },
  );

describe('catalog + inventory permission gates', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        ProductsAdminController,
        ProductsController,
        BrandsController,
        InventoryController,
      ],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        { provide: ProductsService, useValue: anyService() },
        { provide: BrandsService, useValue: anyService() },
        { provide: InventoryService, useValue: anyService() },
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

  it('owner passes without a lookup', async () => {
    forAdmin.mockClear().mockResolvedValue([]);
    const res = await request(app.getHttpServer())
      .post('/admin/inventory/adjust')
      .set('x-test-role', 'owner')
      .send({});
    expect(res.status).not.toBe(403);
    expect(forAdmin).not.toHaveBeenCalled();
  });

  it('public catalog reads need no key', async () => {
    forAdmin.mockClear();
    expect((await request(app.getHttpServer()).get('/catalog/products')).status).toBe(200);
    expect(forAdmin).not.toHaveBeenCalled();
  });

  it('the legacy create route is gone (F-31)', async () => {
    const res = await request(app.getHttpServer())
      .post('/catalog/products')
      .set('x-test-role', 'owner')
      .send({});
    expect(res.status).toBe(404);
  });

  const ID = '00000000-0000-4000-8000-000000000001';
  const routes: [method: 'get' | 'post' | 'patch' | 'delete', path: string, key: string][] = [
    ['get', '/admin/products', 'products.view'],
    ['get', '/admin/products/stats', 'products.view'],
    ['get', `/admin/products/${ID}`, 'products.view'],
    ['get', '/catalog/brands/admin', 'products.view'],
    ['patch', '/admin/products/bulk-status', 'products.publish'],
    ['post', '/admin/products/workspace', 'products.edit'],
    ['patch', `/admin/products/${ID}/workspace`, 'products.edit'],
    ['post', '/admin/products', 'products.edit'],
    ['patch', `/admin/products/${ID}`, 'products.edit'],
    ['delete', `/admin/products/${ID}`, 'products.edit'],
    ['post', '/admin/products/bulk-import', 'products.import'],
    ['post', '/catalog/brands', 'brands.edit'],
    ['patch', `/catalog/brands/${ID}`, 'brands.edit'],
    ['delete', `/catalog/brands/${ID}`, 'brands.edit'],
    ['get', '/admin/inventory', 'inventory.view'],
    ['get', '/admin/inventory/logs', 'inventory.view'],
    ['post', '/admin/inventory/adjust', 'inventory.adjust'],
  ];
  const allKeys = [...new Set(routes.map(([, , key]) => key))];

  describe.each(routes)('%s %s needs %s', (method, path, key) => {
    const call = () =>
      request(app.getHttpServer())[method](path).set('x-test-role', 'staff').send({});

    it('403 for staff with every other key', async () => {
      forAdmin.mockResolvedValue(allKeys.filter((k) => k !== key));
      expect((await call()).status).toBe(403);
    });

    // Guards run before body validation, so anything but 403 means the gate let it through.
    it('passes the gate for staff with only that key', async () => {
      forAdmin.mockResolvedValue([key]);
      expect((await call()).status).not.toBe(403);
    });
  });
});
