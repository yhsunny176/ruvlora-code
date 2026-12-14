import { Reflector } from '@nestjs/core';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { PermissionsGuard } from '../src/modules/permissions/permissions.guard';
import { CAN_KEY } from '../src/modules/auth/can.decorator';
import type { PermissionsService } from '../src/modules/permissions/permissions.service';

function contextFor(user: unknown) {
  return {
    getHandler: () => {},
    getClass: () => {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  let reflector: Reflector;
  let forAdmin: jest.Mock;
  let guard: PermissionsGuard;

  beforeEach(() => {
    reflector = new Reflector();
    forAdmin = jest.fn().mockResolvedValue(['orders.view']);
    guard = new PermissionsGuard(reflector, { forAdmin } as unknown as PermissionsService);
  });

  const requireKey = (key: string | undefined) =>
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((k) => (k === CAN_KEY ? key : undefined));

  it('passes routes without @Can', async () => {
    requireKey(undefined);
    await expect(guard.canActivate(contextFor({ id: 's', role: 'staff' }))).resolves.toBe(true);
    expect(forAdmin).not.toHaveBeenCalled();
  });

  it('lets staff with the key through', async () => {
    requireKey('orders.view');
    await expect(guard.canActivate(contextFor({ id: 's', role: 'staff' }))).resolves.toBe(true);
    expect(forAdmin).toHaveBeenCalledWith({ id: 's', role: 'staff' });
  });

  it('403s staff without the key', async () => {
    requireKey('orders.view');
    forAdmin.mockResolvedValue([]);
    await expect(guard.canActivate(contextFor({ id: 's', role: 'staff' }))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('owner passes every @Can', async () => {
    requireKey('orders.view');
    forAdmin.mockResolvedValue([]);
    await expect(guard.canActivate(contextFor({ id: 'o', role: 'owner' }))).resolves.toBe(true);
  });

  it('403s customers and missing users', async () => {
    requireKey('orders.view');
    await expect(guard.canActivate(contextFor({ id: 'c', role: 'customer' }))).rejects.toThrow(
      ForbiddenException,
    );
    await expect(guard.canActivate(contextFor(undefined))).rejects.toThrow(ForbiddenException);
    expect(forAdmin).not.toHaveBeenCalled();
  });
});
