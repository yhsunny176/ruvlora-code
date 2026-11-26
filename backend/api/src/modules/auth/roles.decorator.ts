import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

export type UserRole = 'owner' | 'manager' | 'staff' | 'customer';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export interface AuthenticatedUser {
  id: string;
  email?: string | undefined;
  role: UserRole;
  phone?: string | undefined;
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
