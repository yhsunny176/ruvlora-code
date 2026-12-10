import {
  PERMISSIONS,
  RolePermissionsSchema,
  withRequires,
  type PermissionKey,
  type RolePermissions,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const permissionKeys = { all: ['admin-permissions'] as const };

export type GrantableRoleName = 'manager' | 'staff';

/** Saved role lists + per-person exceptions (people are sent back unchanged until P15). */
export async function getRolePermissions(): Promise<RolePermissions> {
  const data = await adminApiFetch<{
    roles?: { manager?: unknown; staff?: unknown };
    people?: unknown;
  }>('/admin/permissions');
  const parsed = RolePermissionsSchema.safeParse({
    manager: data?.roles?.manager,
    staff: data?.roles?.staff,
    people: data?.people,
  });
  if (!parsed.success) throw new Error('The server sent permissions in an unexpected format.');
  return parsed.data;
}

export async function saveRolePermissions(input: RolePermissions): Promise<void> {
  await adminApiFetch('/admin/permissions', { method: 'PUT', body: JSON.stringify(input) });
}

const LABEL = new Map<string, string>(PERMISSIONS.map((p) => [p.key, p.label]));
export const permissionLabel = (key: string): string => LABEL.get(key) ?? key;

/** Keys that need `key`, directly or through another key. */
function dependentsOf(key: PermissionKey): Set<PermissionKey> {
  const out = new Set<PermissionKey>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of PERMISSIONS) {
      if (out.has(p.key)) continue;
      if ((p.requires as readonly string[]).some((r) => r === key || out.has(r as PermissionKey))) {
        out.add(p.key);
        grew = true;
      }
    }
  }
  return out;
}

/** Ticking adds prerequisites; unticking also removes everything that depends on the key. */
export function togglePermission(
  keys: readonly PermissionKey[],
  key: PermissionKey,
  on: boolean,
): PermissionKey[] {
  if (on) return withRequires([...keys, key]);
  const drop = dependentsOf(key).add(key);
  return keys.filter((k) => !drop.has(k));
}

/** Same role lists regardless of key order. */
export function sameRoleLists(a: RolePermissions, b: RolePermissions): boolean {
  const eq = (x: readonly string[], y: readonly string[]) =>
    x.length === y.length && [...x].sort().join() === [...y].sort().join();
  return eq(a.manager, b.manager) && eq(a.staff, b.staff);
}
