import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import type { PermissionKey } from '@ruvlora/shared';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { PagesController } from '../src/modules/content/pages.controller';
import { PagesService } from '../src/modules/content/pages.service';
import { BannersController } from '../src/modules/banners/banners.controller';
import { BannersService } from '../src/modules/banners/banners.service';
import { ReviewsAdminController } from '../src/modules/reviews/reviews.controller';
import { ReviewsService } from '../src/modules/reviews/reviews.service';
import { MediaController } from '../src/modules/media/media.controller';
import { MediaService } from '../src/modules/media/media.service';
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
  ['get', '/admin/pages', 'pages.manage'],
  ['get', `/admin/pages/${ID}`, 'pages.manage'],
  ['post', '/admin/pages', 'pages.manage'],
  ['put', `/admin/pages/${ID}`, 'pages.manage'],
  ['delete', `/admin/pages/${ID}`, 'pages.manage'],
  ['get', '/admin/banners', 'banners.manage'],
  ['post', '/admin/banners', 'banners.manage'],
  ['put', '/admin/banners/reorder', 'banners.manage'],
  ['put', `/admin/banners/${ID}`, 'banners.manage'],
  ['patch', `/admin/banners/${ID}/active`, 'banners.manage'],
  ['delete', `/admin/banners/${ID}`, 'banners.manage'],
  ['get', '/admin/reviews', 'reviews.manage'],
  ['post', '/admin/reviews', 'reviews.manage'],
  ['patch', `/admin/reviews/${ID}/status`, 'reviews.manage'],
  ['delete', `/admin/reviews/${ID}`, 'reviews.manage'],
  ['get', '/admin/media', 'media.view'],
  ['post', '/admin/media/upload', 'media.edit'],
  ['post', '/admin/media/convert', 'media.edit'],
  ['post', `/admin/media/batches/${ID}/commit`, 'media.edit'],
  ['post', `/admin/media/batches/${ID}/discard`, 'media.edit'],
  ['patch', `/admin/media/${ID}`, 'media.edit'],
  ['delete', `/admin/media/${ID}`, 'media.edit'],
];

describe('pages, banners, reviews, media permissions', () => {
  let app: NestFastifyApplication;
  const forAdmin = jest.fn();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PagesController, BannersController, ReviewsAdminController, MediaController],
      providers: [
        RolesGuard,
        PermissionsGuard,
        { provide: PermissionsService, useValue: { forAdmin } },
        { provide: PagesService, useValue: anyService() },
        { provide: BannersService, useValue: anyService() },
        { provide: ReviewsService, useValue: anyService() },
        { provide: MediaService, useValue: anyService() },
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

  it('media.view alone does not unlock uploads or deletes', async () => {
    forAdmin.mockResolvedValue(['media.view']);
    expect((await call('post', '/admin/media/upload', 'staff')).status).toBe(403);
    expect((await call('delete', `/admin/media/${ID}`, 'staff')).status).toBe(403);
  });
});
