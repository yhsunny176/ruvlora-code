import {
  effectivePermissions,
  PERMISSIONS,
  RolePermissionsSchema,
  withRequires,
  type GrantablePermissionKey,
  type PermissionKey,
  type RolePermissions,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const permissionKeys = { all: ['admin-permissions'] as const };

export type GrantableRoleName = 'manager' | 'staff';

export type PermissionsAdmin = { id: string; fullName: string; role: GrantableRoleName };

const isPermissionsAdmin = (a: unknown): a is PermissionsAdmin => {
  const v = a as Partial<Record<keyof PermissionsAdmin, unknown>> | null;
  return (
    typeof v?.id === 'string' &&
    typeof v.fullName === 'string' &&
    (v.role === 'manager' || v.role === 'staff')
  );
};

/** Saved role lists + per-person exceptions, and the managers/staff who can get exceptions. */
export async function getRolePermissions(): Promise<{
  settings: RolePermissions;
  admins: PermissionsAdmin[];
}> {
  const data = await adminApiFetch<{
    roles?: { manager?: unknown; staff?: unknown };
    people?: unknown;
    admins?: unknown;
  }>('/admin/permissions');
  const settings = RolePermissionsSchema.safeParse({
    manager: data?.roles?.manager,
    staff: data?.roles?.staff,
    people: data?.people,
  });
  const admins = data?.admins;
  if (!settings.success || !Array.isArray(admins) || !admins.every(isPermissionsAdmin)) {
    throw new Error('The server sent permissions in an unexpected format.');
  }
  return { settings: settings.data, admins };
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

/** What the person's role alone gives them (their exceptions ignored). */
export const roleKeys = (s: RolePermissions, role: GrantableRoleName): PermissionKey[] =>
  effectivePermissions(role, { ...s, people: {} });

/** Sets the person's ticks to `key` on/off, stored as allow/deny exceptions against their role. */
export function togglePersonPermission(
  s: RolePermissions,
  admin: Pick<PermissionsAdmin, 'id' | 'role'>,
  key: PermissionKey,
  on: boolean,
): RolePermissions {
  const base = roleKeys(s, admin.role);
  const wanted = togglePermission(effectivePermissions(admin.role, s, admin.id), key, on);
  // Owner-only keys are never in a role list and have no checkbox, so these are grantable.
  const allow = wanted.filter((k) => !base.includes(k)) as GrantablePermissionKey[];
  const deny = base.filter((k) => !wanted.includes(k)) as GrantablePermissionKey[];
  if (!allow.length && !deny.length) return resetPerson(s, admin.id);
  return { ...s, people: { ...s.people, [admin.id]: { allow, deny } } };
}

export function resetPerson(s: RolePermissions, id: string): RolePermissions {
  const { [id]: _dropped, ...people } = s.people;
  return { ...s, people };
}

/** Same role lists and exceptions regardless of key order. */
export function samePermissions(a: RolePermissions, b: RolePermissions): boolean {
  const eq = (x: readonly string[] = [], y: readonly string[] = []) =>
    x.length === y.length && [...x].sort().join() === [...y].sort().join();
  const ids = new Set([...Object.keys(a.people), ...Object.keys(b.people)]);
  return (
    eq(a.manager, b.manager) &&
    eq(a.staff, b.staff) &&
    [...ids].every(
      (id) =>
        Boolean(a.people[id]) === Boolean(b.people[id]) &&
        eq(a.people[id]?.allow, b.people[id]?.allow) &&
        eq(a.people[id]?.deny, b.people[id]?.deny),
    )
  );
}
