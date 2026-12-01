import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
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
  constructor(
    private reflector: Reflector,
    private authService: AuthService,
  ) {}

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
    request.user = user;

    return true;
  }
}
