import { Reflector } from '@nestjs/core';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { AuthService } from '../src/modules/auth/auth.service';
import type { AdminAuthRepositoryPort } from '../src/modules/auth/admin-auth.service';
import { AUTH_SCOPE_KEY, IS_PUBLIC_KEY, ROLES_KEY } from '../src/modules/auth/roles.decorator';

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let reflector: Reflector;
  let authService: AuthService;
  let adminRepo: { findAdminById: jest.Mock };

  beforeEach(() => {
    adminRepo = { findAdminById: jest.fn().mockResolvedValue({ id: 'x', isActive: true }) };
    reflector = new Reflector();
    authService = {
      verifyToken: jest.fn(),
    } as unknown as AuthService;
    guard = new AuthGuard(reflector, authService, adminRepo as unknown as AdminAuthRepositoryPort);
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

  describe('disabled admins lose access at once (F-18)', () => {
    const bearer = (role: string) => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      (authService.verifyToken as jest.Mock).mockResolvedValue({
        id: 'admin-7',
        role,
        rawClaims: {},
      });
      return {
        getHandler: () => {},
        getClass: () => {},
        switchToHttp: () => ({
          getRequest: () => ({ headers: { authorization: 'Bearer still.valid.jwt' } }),
        }),
      } as any;
    };

    it('rejects a still-valid token of a deactivated admin', async () => {
      adminRepo.findAdminById.mockResolvedValue({ id: 'admin-7', isActive: false });
      await expect(guard.canActivate(bearer('staff'))).rejects.toThrow(UnauthorizedException);
      expect(adminRepo.findAdminById).toHaveBeenCalledWith('admin-7');
    });

    it('rejects a still-valid token of a deleted admin', async () => {
      adminRepo.findAdminById.mockResolvedValue(null);
      await expect(guard.canActivate(bearer('manager'))).rejects.toThrow(UnauthorizedException);
    });

    it('lets an active admin through', async () => {
      await expect(guard.canActivate(bearer('owner'))).resolves.toBe(true);
    });

    it('does not look up customers', async () => {
      await expect(guard.canActivate(bearer('customer'))).resolves.toBe(true);
      expect(adminRepo.findAdminById).not.toHaveBeenCalled();
    });
  });
});
