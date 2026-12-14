import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import type { PermissionKey } from '@ruvlora/shared';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { SettingsController } from '../src/modules/settings/settings.controller';
import { DeliveryZonesService } from '../src/modules/settings/delivery-zones.service';
import { SettingsService } from '../src/modules/settings/settings.service';
import { RedirectsService } from '../src/modules/settings/redirects.service';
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
  ['get', '/settings/admin/delivery-zones', 'deliveryZones.view'],
  ['post', '/settings/admin/delivery-zones', 'deliveryZones.edit'],
  ['patch', `/settings/admin/delivery-zones/${ID}`, 'deliveryZones.edit'],
  ['get', '/settings/admin', 'settings.view'],
  ['put', '/settings/admin/general', 'settings.edit'],
  ['get', '/settings/admin/redirects', 'redirects.view'],
  ['post', '/settings/admin/redirects', 'redirects.edit'],
  ['patch', `/settings/admin/redirects/${ID}`, 'redirects.edit'],
  ['delete', `/settings/admin/redirects/${ID}`, 'redirects.edit'],
];

describe('settings, delivery zones, redirects permissions', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        { provide: DeliveryZonesService, useValue: anyService() },
        { provide: SettingsService, useValue: anyService() },
        { provide: RedirectsService, useValue: anyService() },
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

  it('view keys alone do not unlock edits', async () => {
    forAdmin.mockResolvedValue(['settings.view', 'deliveryZones.view', 'redirects.view']);
    expect((await call('put', '/settings/admin/general', 'staff')).status).toBe(403);
    expect((await call('post', '/settings/admin/delivery-zones', 'staff')).status).toBe(403);
    expect((await call('delete', `/settings/admin/redirects/${ID}`, 'staff')).status).toBe(403);
  });

  it('public routes need no sign-in', async () => {
    expect((await request(app.getHttpServer()).get('/settings/public')).status).toBe(200);
    expect((await request(app.getHttpServer()).get('/settings/delivery-zones')).status).toBe(200);
  });
});
