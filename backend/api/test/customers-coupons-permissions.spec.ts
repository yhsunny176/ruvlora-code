import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import type { PermissionKey } from '@ruvlora/shared';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { CustomersController } from '../src/modules/customers/customers.controller';
import { CustomersService } from '../src/modules/customers/customers.service';
import { BlocklistController } from '../src/modules/customers/blocklist.controller';
import { BlocklistService } from '../src/modules/customers/blocklist.service';
import { FraudCheckController } from '../src/modules/fraud-check/fraud-check.controller';
import { FraudCheckService } from '../src/modules/fraud-check/fraud-check.service';
import { CouponsController } from '../src/modules/coupons/coupons.controller';
import { CouponsService } from '../src/modules/coupons/coupons.service';
import { PermissionsGuard } from '../src/modules/permissions/permissions.guard';
import { PermissionsService } from '../src/modules/permissions/permissions.service';

/** Stands in for token auth: the `x-test-role` header becomes the signed-in user. */
const headerAuth: CanActivate = {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.user = { id: 'admin-1', role: req.headers['x-test-role'], rawClaims: {} };
    return true;
  },
};

/** Every service method resolves to `{}`; bodies may fail validation (400), which is fine: only 403 matters. */
const anyService = () =>
  new Proxy(
    {},
    {
      // Nest probes `then` and lifecycle hooks on providers; leave those undefined.
      get: (_, prop) =>
        typeof prop === 'string' && prop !== 'then' && !/^(on|before)[A-Z]/.test(prop)
          ? jest.fn().mockResolvedValue({})
          : undefined,
    },
  );

const ID = '00000000-0000-4000-8000-000000000001';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
const routes: [Method, string, PermissionKey][] = [
  ['get', '/admin/customers', 'customers.view'],
  ['get', '/admin/customers/stats', 'customers.view'],
  ['get', `/admin/customers/${ID}`, 'customers.view'],
  ['post', '/admin/customers', 'customers.edit'],
  ['patch', `/admin/customers/${ID}`, 'customers.edit'],
  ['post', `/admin/customers/${ID}/phones`, 'customers.edit'],
  ['patch', `/admin/customers/${ID}/phones/${ID}`, 'customers.edit'],
  ['delete', `/admin/customers/${ID}/phones/${ID}`, 'customers.edit'],
  ['post', `/admin/customers/${ID}/addresses`, 'customers.edit'],
  ['put', `/admin/customers/${ID}/addresses/${ID}`, 'customers.edit'],
  ['delete', `/admin/customers/${ID}/addresses/${ID}`, 'customers.edit'],
  ['post', `/admin/customers/${ID}/merge`, 'customers.edit'],
  ['delete', `/admin/customers/${ID}`, 'customers.edit'],
  ['post', `/admin/customers/${ID}/block`, 'customers.edit'],
  ['post', `/admin/customers/${ID}/unblock`, 'customers.edit'],
  ['get', '/admin/blocklist', 'blocklist.manage'],
  ['post', '/admin/blocklist', 'blocklist.manage'],
  ['delete', `/admin/blocklist/${ID}`, 'blocklist.manage'],
  ['post', '/admin/fraud-check/lookup', 'fraudCheck.lookup'],
  ['get', '/admin/fraud-check/settings', 'fraudCheck.settingsView'],
  ['get', '/admin/coupons', 'coupons.view'],
  ['post', '/admin/coupons', 'coupons.edit'],
  ['put', `/admin/coupons/${ID}`, 'coupons.edit'],
  ['patch', `/admin/coupons/${ID}/active`, 'coupons.edit'],
  ['delete', `/admin/coupons/${ID}`, 'coupons.edit'],
];

describe('customers, blocklist, fraud check, coupons permissions', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        CustomersController,
        BlocklistController,
        FraudCheckController,
        CouponsController,
      ],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        { provide: CustomersService, useValue: anyService() },
        { provide: BlocklistService, useValue: anyService() },
        { provide: FraudCheckService, useValue: anyService() },
        { provide: CouponsService, useValue: anyService() },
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

  const call = (method: Method, path: string, role: string) =>
    request(app.getHttpServer())[method](path).set('x-test-role', role).send({});

  describe.each(routes)('%s %s', (method, path, key) => {
    it.each(['staff', 'manager'])(`403 for %s without ${key}`, async (role) => {
      forAdmin.mockResolvedValue([]);
      expect((await call(method, path, role)).status).toBe(403);
    });

    it(`not 403 for staff with ${key}`, async () => {
      forAdmin.mockResolvedValue([key]);
      expect((await call(method, path, 'staff')).status).not.toBe(403);
    });

    it('not 403 for owner', async () => {
      forAdmin.mockResolvedValue([]);
      expect((await call(method, path, 'owner')).status).not.toBe(403);
    });
  });

  it('view key alone does not unlock edit routes', async () => {
    forAdmin.mockResolvedValue(['customers.view', 'coupons.view']);
    expect((await call('post', '/admin/customers', 'staff')).status).toBe(403);
    expect((await call('post', '/admin/coupons', 'staff')).status).toBe(403);
  });

  it('fraud-check settings PUT stays owner-only even with every key', async () => {
    forAdmin.mockResolvedValue(['fraudCheck.settings', 'fraudCheck.settingsView']);
    expect((await call('put', '/admin/fraud-check/settings', 'manager')).status).toBe(403);
  });
});
