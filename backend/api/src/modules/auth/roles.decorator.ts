import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthAppScope } from '../../database/schema';

export type UserRole = 'owner' | 'manager' | 'staff' | 'customer';
export type AuthAssuranceLevel = 'aal1' | 'aal2';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const AUTH_SCOPE_KEY = 'authScope';
export const AuthScope = (scope: AuthAppScope) => SetMetadata(AUTH_SCOPE_KEY, scope);

export interface AuthenticatedUser {
  id: string;
  email?: string | undefined;
  role: UserRole;
  phone?: string | undefined;
  appScope?: AuthAppScope | undefined;
  sessionId?: string | undefined;
  aal?: AuthAssuranceLevel | undefined;
  rawClaims: Record<string, unknown>;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;

    if (!user) return null;
    return data ? user[data] : user;
  },
);
