import 'reflect-metadata';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { CAN_KEY } from '../src/modules/auth/can.decorator';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { PermissionsGuard } from '../src/modules/permissions/permissions.guard';
import { IS_PUBLIC_KEY, ROLES_KEY, type UserRole } from '../src/modules/auth/roles.decorator';

/**
 * Every admin route must say who may call it: a `@Can(key)` permission, or `@Roles('owner')`.
 * A new admin route without either would fall back to "any signed-in admin", so this fails.
 */

// Signed-in admin's own session (login state, two-factor, sign-out): any admin role, no permission key.
const SELF_SERVICE_PREFIX = 'admin/auth/';

type Route = {
  method: string;
  path: string;
  roles?: UserRole[];
  can?: string;
  isPublic?: boolean;
  guards: unknown[];
};

function controllerFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return controllerFiles(full);
    // health.controller pulls ESM-only @nestjs/terminus that Jest can't require; it has no admin routes.
    return e.name.endsWith('.controller.ts') && e.name !== 'health.controller.ts' ? [full] : [];
  });
}

const join2 = (a: string, b: string) =>
  [a, b]
    .map((s) => s.replace(/^\/|\/$/g, ''))
    .filter(Boolean)
    .join('/');

function collectRoutes(): Route[] {
  const routes: Route[] = [];
  for (const file of controllerFiles(join(__dirname, '../src/modules'))) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(file) as Record<string, unknown>;
    for (const cls of Object.values(mod)) {
      if (typeof cls !== 'function') continue;
      const base = Reflect.getMetadata(PATH_METADATA, cls) as string | undefined;
      if (base === undefined) continue;
      const proto = (cls as { prototype: object }).prototype;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler = (proto as Record<string, unknown>)[name];
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const sub = Reflect.getMetadata(PATH_METADATA, handler) as string | undefined;
        if (sub === undefined) continue;
        const meta = <T>(key: string) =>
          (Reflect.getMetadata(key, handler) ?? Reflect.getMetadata(key, cls)) as T | undefined;
        routes.push({
          method: RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) as number] ?? '?',
          path: join2(base, sub),
          roles: meta<UserRole[]>(ROLES_KEY),
          can: meta<string>(CAN_KEY),
          isPublic: meta<boolean>(IS_PUBLIC_KEY),
          guards: [
            ...((Reflect.getMetadata(GUARDS_METADATA, cls) as unknown[]) ?? []),
            ...((Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[]) ?? []),
          ],
        });
      }
    }
  }
  return routes;
}

const isAdminRoute = (r: Route) =>
  r.path === 'admin' ||
  r.path.startsWith('admin/') ||
  (r.roles ?? []).some((role) => role !== 'customer');

describe('admin route coverage', () => {
  const routes = collectRoutes();

  it('finds the admin controllers', () => {
    expect(routes.filter(isAdminRoute).length).toBeGreaterThan(50);
  });

  it('every non-public admin route has @Can or @Roles("owner")', () => {
    const uncovered = routes
      .filter((r) => isAdminRoute(r) && !r.isPublic && !r.path.startsWith(SELF_SERVICE_PREFIX))
      .filter((r) => !r.can && !(r.roles?.length === 1 && r.roles[0] === 'owner'))
      .map((r) => `${r.method} /${r.path} roles=${JSON.stringify(r.roles ?? [])}`);
    expect(uncovered).toEqual([]);
  });

  it('guards that read the metadata are attached (guards are per route, not global)', () => {
    const missing = routes
      .filter((r) => !r.isPublic && (r.can || r.roles?.length))
      .flatMap((r) => {
        const need = [
          AuthGuard,
          ...(r.roles?.length ? [RolesGuard] : []),
          ...(r.can ? [PermissionsGuard] : []),
        ];
        return need
          .filter((g) => !r.guards.includes(g))
          .map((g) => `${r.method} /${r.path} lacks ${g.name}`);
      });
    expect(missing).toEqual([]);
  });

  it('no @Can route is public (the key would never be checked)', () => {
    expect(routes.filter((r) => r.can && r.isPublic).map((r) => `${r.method} /${r.path}`)).toEqual(
      [],
    );
  });
});
