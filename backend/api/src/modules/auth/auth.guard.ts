import {
  Inject,
  Injectable,
  Optional,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import {
  ADMIN_AUTH_REPO_PORT,
  DrizzleAdminAuthRepository,
  type AdminAuthRepositoryPort,
} from './admin-auth.service';
import type { AuthAppScope } from '../../database/schema';
import { readScopedAuthCookie } from './auth-cookies.util';
import { AuthService } from './auth.service';
import {
  AUTH_SCOPE_KEY,
  IS_PUBLIC_KEY,
  ROLES_KEY,
  type AuthenticatedUser,
  type UserRole,
} from './roles.decorator';

function isAdminRoutePath(rawUrl: string | undefined): boolean {
  if (!rawUrl) {
    return false;
  }
  const pathOnly = rawUrl.split('?')[0] ?? '';
  return pathOnly === '/admin' || pathOnly.startsWith('/admin/');
}

function isAdminOnlyRoles(roles: UserRole[] | undefined): boolean {
  return (
    Array.isArray(roles) &&
    roles.length > 0 &&
    roles.every((role) => role === 'owner' || role === 'manager' || role === 'staff')
  );
}

function assertAdminMfaAssurance(
  user: AuthenticatedUser,
  inferredScope: AuthAppScope | undefined,
): void {
  // Password-only admin sessions carry `mfa_off`; the API only signs it for admins who turned
  // two-factor off, and refresh / me re-check the admin's current setting.
  if (inferredScope === 'admin' && user.aal !== 'aal2' && user.rawClaims['mfa_off'] !== true) {
    throw new ForbiddenException({
      code: 'MFA_REQUIRED',
      message: 'Two-factor verification (aal2) is required for admin access.',
    });
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly admins: AdminAuthRepositoryPort;

  constructor(
    private reflector: Reflector,
    private authService: AuthService,
    @Optional() @Inject(ADMIN_AUTH_REPO_PORT) admins?: AdminAuthRepositoryPort,
  ) {
    this.admins = admins ?? new DrizzleAdminAuthRepository();
  }

  /** F-18: a deactivated or deleted admin loses access at once, not when the 15-min token expires. */
  private async assertAdminStillActive(user: AuthenticatedUser): Promise<void> {
    if (user.role !== 'owner' && user.role !== 'manager' && user.role !== 'staff') return;
    const admin = await this.admins.findAdminById(user.id);
    if (!admin?.isActive) {
      throw new UnauthorizedException({
        code: 'ADMIN_DISABLED',
        message: 'This admin account is no longer active.',
      });
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const explicitScope = this.reflector.getAllAndOverride<AuthAppScope | undefined>(
      AUTH_SCOPE_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest<FastifyRequest & { user?: unknown }>();
    const inferredScope: AuthAppScope | undefined =
      explicitScope ??
      (isAdminRoutePath(request.url) || isAdminOnlyRoles(requiredRoles) ? 'admin' : undefined);
    const cookieLookupScope: AuthAppScope = inferredScope ?? 'web';

    const cookieHeader =
      typeof request.headers?.['cookie'] === 'string' ? request.headers['cookie'] : undefined;
    const cookieToken = readScopedAuthCookie(cookieHeader, cookieLookupScope, 'access');

    if (cookieToken) {
      const user = await this.authService.verifyToken(cookieToken, cookieLookupScope);
      assertAdminMfaAssurance(user, inferredScope);
      await this.assertAdminStillActive(user);
      request.user = user;
      return true;
    }

    const authHeader = request.headers?.['authorization'];
    if (!authHeader || typeof authHeader !== 'string') {
      throw new UnauthorizedException('Missing authorization credentials');
    }

    const [scheme, bearerToken] = authHeader.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !bearerToken) {
      throw new UnauthorizedException('Invalid authorization format. Expected: Bearer <token>');
    }

    const user = await this.authService.verifyToken(bearerToken, inferredScope);
    assertAdminMfaAssurance(user, inferredScope);
    await this.assertAdminStillActive(user);
    request.user = user;

    return true;
  }
}
