import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';
import { RolesGuard } from '../src/modules/auth/roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('should allow access if no roles are required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { role: 'customer' } }),
      }),
    } as any;

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should allow owner to access manager-only route (owner passes every role check)', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['manager']);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { role: 'owner' } }),
      }),
    } as any;

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should deny staff from accessing manager-only route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['manager']);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { role: 'staff' } }),
      }),
    } as any;

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('should allow staff to access staff route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['staff']);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { role: 'staff' } }),
      }),
    } as any;

    expect(guard.canActivate(context)).toBe(true);
  });

  it('has no role hierarchy: manager is denied a staff-only route (permissions decide instead)', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['staff']);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { role: 'manager' } }),
      }),
    } as any;

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('denies customers on admin routes', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['owner', 'manager', 'staff']);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { role: 'customer' } }),
      }),
    } as any;

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
