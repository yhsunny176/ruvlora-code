import { Reflector } from '@nestjs/core';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { AuthService } from '../src/modules/auth/auth.service';
import { AUTH_SCOPE_KEY, IS_PUBLIC_KEY, ROLES_KEY } from '../src/modules/auth/roles.decorator';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let reflector: Reflector;
  let authService: AuthService;

  beforeEach(() => {
    reflector = new Reflector();
    authService = {
      verifyToken: jest.fn(),
    } as unknown as AuthService;
    guard = new AuthGuard(reflector, authService);
  });

  it('should allow access to public routes', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ headers: {} }),
      }),
    } as any;

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
  });

  it('should throw UnauthorizedException when authorization header is missing', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => ({ headers: {} }),
      }),
    } as any;

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('should verify token and attach user to request', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const mockUser = {
      id: 'user-123',
      email: 'staff@ruvlora.com',
      role: 'staff' as const,
      rawClaims: {},
    };
    (authService.verifyToken as jest.Mock).mockResolvedValue(mockUser);

    const req = {
      headers: { authorization: 'Bearer valid.jwt.token' },
      user: undefined,
    };
    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as any;

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(req.user).toEqual(mockUser);
  });

  it('uses admin cookie scope for admin-role routes outside /admin/* (e.g. /catalog/brands/admin)', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
      if (key === IS_PUBLIC_KEY) return false;
      if (key === AUTH_SCOPE_KEY) return undefined;
      if (key === ROLES_KEY) return ['owner', 'manager', 'staff'];
      return undefined;
    });

    const mockAdmin = {
      id: 'owner-1',
      email: 'owner@ruvlora.com',
      role: 'owner' as const,
      appScope: 'admin' as const,
      aal: 'aal2' as const,
      rawClaims: {},
    };
    (authService.verifyToken as jest.Mock).mockResolvedValue(mockAdmin);

    const req = {
      url: '/catalog/brands/admin',
      headers: { cookie: 'ruvlora_admin_at=admin.jwt.token' },
      user: undefined,
    };
    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as any;

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(authService.verifyToken).toHaveBeenCalledWith('admin.jwt.token', 'admin');
    expect(req.user).toEqual(mockAdmin);
  });

  it('enforces aal2 MFA when @AuthScope("admin") is set on non-/admin/* routes', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockImplementation((key: unknown) => {
      if (key === IS_PUBLIC_KEY) return false;
      if (key === AUTH_SCOPE_KEY) return 'admin';
      if (key === ROLES_KEY) return ['owner', 'manager', 'staff'];
      return undefined;
    });

    (authService.verifyToken as jest.Mock).mockResolvedValue({
      id: 'owner-1',
      email: 'owner@ruvlora.com',
      role: 'owner',
      appScope: 'admin',
      aal: 'aal1',
      rawClaims: {},
    });

    const req = {
      url: '/catalog/brands/admin',
      headers: { cookie: 'ruvlora_admin_at=admin.aal1.token' },
      user: undefined,
    };
    const context = {
      getHandler: () => {},
      getClass: () => {},
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as any;

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });
});
