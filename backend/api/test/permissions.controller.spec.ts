import { type CanActivate, type ExecutionContext } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { OWNER_ONLY_PERMISSIONS } from '@ruvlora/shared';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { PermissionsController } from '../src/modules/permissions/permissions.controller';
import {
  normalizeRolePermissions,
  permissionsDiff,
  PermissionsService,
} from '../src/modules/permissions/permissions.service';

const ORIGIN = 'http://localhost:3001';
const PERSON = '11111111-1111-4111-8111-111111111111';

/** Stands in for token auth: the `x-test-role` header becomes the signed-in user. */
const headerAuth: CanActivate = {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    req.user = { id: 'admin-1', role: req.headers['x-test-role'], rawClaims: {} };
    return true;
  },
};

describe('GET/PUT /admin/permissions', () => {
  let app: NestFastifyApplication;
  const adminView = jest.fn().mockResolvedValue({ roles: {} });
  const save = jest.fn().mockImplementation(async (v: unknown) => v);

  beforeAll(async () => {
    process.env.ADMIN_URL = ORIGIN;
    const moduleRef = await Test.createTestingModule({
      controllers: [PermissionsController],
      providers: [
        RolesGuard,
        { provide: PermissionsService, useValue: { adminView, save } },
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
  afterEach(() => jest.clearAllMocks());

  const body = { manager: ['orders.view'], staff: [], people: {} };
  const put = (role: string, payload: unknown = body, origin = ORIGIN) =>
    request(app.getHttpServer())
      .put('/admin/permissions')
      .set('x-test-role', role)
      .set('origin', origin)
      .send(payload as object);

  it.each(['manager', 'staff'])('%s gets 403 on GET and PUT', async (role) => {
    expect(
      (await request(app.getHttpServer()).get('/admin/permissions').set('x-test-role', role))
        .status,
    ).toBe(403);
    expect((await put(role)).status).toBe(403);
    expect(save).not.toHaveBeenCalled();
  });

  it('owner can read', async () => {
    const res = await request(app.getHttpServer())
      .get('/admin/permissions')
      .set('x-test-role', 'owner');
    expect(res.status).toBe(200);
    expect(adminView).toHaveBeenCalled();
  });

  it('blocks a cross-site PUT before any write', async () => {
    expect((await put('owner', body, 'https://evil.example')).status).toBe(403);
    expect(save).not.toHaveBeenCalled();
  });

  it.each([
    ['owner-only key', { ...body, staff: [OWNER_ONLY_PERMISSIONS[0]] }],
    ['unknown key', { ...body, manager: ['nope.unknown'] }],
    [
      'owner-only key for a person',
      { ...body, people: { [PERSON]: { allow: [OWNER_ONLY_PERMISSIONS[0]], deny: [] } } },
    ],
    ['missing role list', { manager: [], people: {} }],
    ['products.publish for staff', { ...body, staff: ['products.publish'] }],
  ])('rejects %s with 400', async (_name, payload) => {
    expect((await put('owner', payload)).status).toBe(400);
    expect(save).not.toHaveBeenCalled();
  });

  it('saves a valid body as the owner', async () => {
    const res = await put('owner');
    expect(res.status).toBe(200);
    expect(save).toHaveBeenCalledWith(body, expect.objectContaining({ id: 'admin-1' }));
  });
});

describe('normalizeRolePermissions', () => {
  it('adds prerequisites to role lists and person allows, and drops empty exceptions', () => {
    const out = normalizeRolePermissions({
      manager: ['orders.delete'],
      staff: [],
      people: {
        [PERSON]: { allow: ['orders.edit'], deny: [] },
        '22222222-2222-4222-8222-222222222222': { allow: [], deny: [] },
      },
    });
    expect(out.manager.sort()).toEqual(['orders.delete', 'orders.trash', 'orders.view']);
    expect(out.people).toEqual({ [PERSON]: { allow: ['orders.edit', 'orders.view'], deny: [] } });
  });
});

describe('permissionsDiff', () => {
  it('lists added and removed keys per role and changed people', () => {
    const diff = permissionsDiff(
      { manager: ['orders.view'], staff: ['orders.view'], people: {} },
      {
        manager: ['orders.view', 'customers.view'],
        staff: [],
        people: { [PERSON]: { allow: ['customers.view'], deny: [] } },
      },
    );
    expect(diff).toEqual({
      manager: { added: ['customers.view'], removed: [] },
      staff: { added: [], removed: ['orders.view'] },
      people: { [PERSON]: { before: null, after: { allow: ['customers.view'], deny: [] } } },
    });
  });
});
