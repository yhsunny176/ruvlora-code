import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { db } from '../src/database';
import {
  adminTrustedDevices,
  adminUsers,
  auditLogs,
  authSessions,
  authTokens,
} from '../src/database/schema';
import type { AuthMailerService } from '../src/modules/auth/auth-mailer.service';
import type { AuthSecurityService } from '../src/modules/auth/auth-security.service';
import { ROLES_KEY, type AuthenticatedUser } from '../src/modules/auth/roles.decorator';
import { AdminUsersController } from '../src/modules/admin-users/admin-users.controller';
import { AdminUsersService } from '../src/modules/admin-users/admin-users.service';

const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;
const OWNER = id(1);
const actor = { id: OWNER, ipAddress: '203.0.113.9' };
const ORIGIN = 'http://localhost:3001';

type Row = Record<string, unknown>;

function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['where', 'limit', 'for', 'orderBy']) c[m] = () => c;
  c.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return c;
}

const admin = (n: number, over: Row = {}): Row => ({
  id: id(n),
  email: `a${n}@ruvlora.test`,
  fullName: `Admin ${n}`,
  role: 'staff',
  isActive: true,
  ...over,
});

beforeAll(() => {
  process.env.ADMIN_URL = ORIGIN;
});
afterEach(() => jest.restoreAllMocks());

describe('AdminUsersService', () => {
  let target: Row | undefined;
  let otherOwners: Row[];
  const updates: Array<{ table: unknown; values: Row }> = [];
  const inserts: Array<{ table: unknown; values: Row }> = [];
  const deletes: unknown[] = [];
  let mailer: { sendAdminInvite: jest.Mock };
  let security: { hashPassword: jest.Mock; issueToken: jest.Mock };
  let selectCalls: number;

  beforeEach(() => {
    updates.length = 0;
    inserts.length = 0;
    deletes.length = 0;
    otherOwners = [];
    selectCalls = 0;
    const tx = {
      // First select locks the target; a second one looks for other active owners.
      select: jest.fn(() => ({
        from: () => chain(selectCalls++ === 0 ? (target ? [target] : []) : otherOwners),
      })),
      update: jest.fn((table: unknown) => ({
        set: (values: Row) => {
          updates.push({ table, values });
          return { where: () => Promise.resolve(undefined) };
        },
      })),
      delete: jest.fn((table: unknown) => {
        deletes.push(table);
        return { where: () => Promise.resolve(undefined) };
      }),
      insert: jest.fn((table: unknown) => ({
        values: (values: Row) => {
          inserts.push({ table, values });
          const r = chain(undefined) as Record<string, unknown>;
          r.returning = () => Promise.resolve([{ id: id(5) }]);
          return r;
        },
      })),
    };
    jest.spyOn(db, 'transaction').mockImplementation(async (cb: any) => cb(tx));
    mailer = { sendAdminInvite: jest.fn().mockResolvedValue({ delivered: true }) };
    security = {
      hashPassword: jest.fn().mockResolvedValue('scrypt$salt$hash'),
      issueToken: jest.fn().mockResolvedValue({ rawToken: 'raw-token/+=' }),
    };
  });

  const service = () =>
    new AdminUsersService(
      security as unknown as AuthSecurityService,
      mailer as unknown as AuthMailerService,
    );
  const revoked = () =>
    updates.filter((u) => u.table === authSessions || u.table === adminTrustedDevices);
  const adminUpdate = () => updates.find((u) => u.table === adminUsers)?.values;
  const audit = () => inserts.filter((i) => i.table === auditLogs).map((i) => i.values);

  it.each([
    ['update', () => service().update(OWNER, { role: 'staff' }, actor)],
    ['reset two-factor', () => service().resetTwoFactor(OWNER, actor)],
    ['sign out', () => service().signOut(OWNER, actor)],
    ['password link', () => service().resendSetPasswordLink(OWNER, actor)],
    ['delete', () => service().remove(OWNER, actor)],
  ])('refuses to %s the owner’s own account', async (_label, run) => {
    await expect(run()).rejects.toBeInstanceOf(BadRequestException);
    expect(updates).toHaveLength(0);
  });

  it.each([
    ['demoting', { role: 'manager' as const }],
    ['deactivating', { isActive: false }],
  ])('refuses %s the last active owner', async (_label, change) => {
    target = admin(2, { role: 'owner' });
    otherOwners = [];
    await expect(service().update(id(2), change, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(adminUpdate()).toBeUndefined();
  });

  it('demotes an owner when another active owner remains, signs them out and audits', async () => {
    target = admin(2, { role: 'owner' });
    otherOwners = [{ id: OWNER }];
    await service().update(id(2), { role: 'manager' }, actor);
    expect(adminUpdate()).toMatchObject({ role: 'manager' });
    expect(revoked()).toHaveLength(2);
    expect(audit()[0]).toMatchObject({
      adminId: OWNER,
      action: 'admin_user.update',
      entityId: id(2),
      diffJson: { before: { role: 'owner', isActive: true }, after: { role: 'manager' } },
    });
  });

  it('deactivates staff without an owner check and signs them out', async () => {
    target = admin(3);
    await service().update(id(3), { isActive: false }, actor);
    expect(selectCalls).toBe(1);
    expect(adminUpdate()).toMatchObject({ isActive: false });
    expect(revoked()).toHaveLength(2);
  });

  it('refuses to delete the last active owner', async () => {
    target = admin(2, { role: 'owner' });
    otherOwners = [];
    await expect(service().remove(id(2), actor)).rejects.toBeInstanceOf(ConflictException);
    expect(deletes).toHaveLength(0);
  });

  it('deletes an admin, signs them out, voids their links and audits who it was', async () => {
    target = admin(3);
    await service().remove(id(3), actor);
    expect(deletes).toEqual([adminUsers]);
    expect(revoked()).toHaveLength(2);
    expect(updates.some((u) => u.table === authTokens && u.values.usedAt instanceof Date)).toBe(
      true,
    );
    expect(audit()[0]).toMatchObject({
      action: 'admin_user.delete',
      entityId: id(3),
      diffJson: { email: 'a3@ruvlora.test', fullName: 'Admin 3', role: 'staff' },
    });
  });

  it('reset two-factor clears the authenticator but keeps two-factor required', async () => {
    target = admin(3);
    await service().resetTwoFactor(id(3), actor);
    expect(adminUpdate()).toMatchObject({
      mfaEnabled: true,
      totpSecretEncrypted: null,
      mfaEnrolledAt: null,
    });
    expect(revoked()).toHaveLength(2);
    expect(audit()[0]).toMatchObject({ action: 'admin_user.reset_mfa' });
  });

  it('creates an admin with a random password and emails an encoded set-password link', async () => {
    const result = await service().create(
      { fullName: 'New Staff', email: 'new@ruvlora.test', role: 'staff' },
      actor,
    );
    expect(result).toEqual({ id: id(5), emailSent: true });
    expect(security.hashPassword.mock.calls[0]?.[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(security.issueToken).toHaveBeenCalledWith(
      expect.objectContaining({ userId: id(5), appScope: 'admin', purpose: 'password_reset' }),
    );
    expect(mailer.sendAdminInvite.mock.calls[0]?.[0]).toMatchObject({
      to: 'new@ruvlora.test',
      setPasswordUrl: `${ORIGIN}/reset-password?token=raw-token%2F%2B%3D`,
    });
    expect(audit()[0]).toMatchObject({ action: 'admin_user.create', entityId: id(5) });
  });

  it('keeps the account when the invite email fails, so the owner can resend', async () => {
    mailer.sendAdminInvite.mockRejectedValue(new Error('smtp down'));
    await expect(
      service().create({ fullName: 'New Staff', email: 'new@ruvlora.test', role: 'staff' }, actor),
    ).resolves.toEqual({ id: id(5), emailSent: false });
  });

  it('turns a duplicate email into a clear 409', async () => {
    jest
      .spyOn(db, 'transaction')
      .mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));
    await expect(
      service().create({ fullName: 'Dup', email: 'a2@ruvlora.test', role: 'staff' }, actor),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mailer.sendAdminInvite).not.toHaveBeenCalled();
  });
});

describe('AdminUsersController', () => {
  it('is restricted to the owner role', () => {
    expect(new Reflector().get(ROLES_KEY, AdminUsersController)).toEqual(['owner']);
  });

  it('blocks a cross-site write before calling the service', async () => {
    process.env.ADMIN_URL = ORIGIN;
    const service = { signOut: jest.fn() };
    const controller = new AdminUsersController(service as unknown as AdminUsersService);
    await expect(
      controller.signOut({ id: OWNER } as AuthenticatedUser, id(3), {
        headers: { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
        ip: '1.1.1.1',
        socket: {},
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.signOut).not.toHaveBeenCalled();
  });
});
