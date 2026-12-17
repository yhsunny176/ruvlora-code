import { BadRequestException, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import {
  defaultPermissions,
  effectivePermissions,
  GrantablePermissionKeySchema,
  PERMISSIONS,
  RolePermissionsSchema,
  STAFF_NEVER_PERMISSIONS,
  withRequires,
  type AdminRoleValue,
  type GrantablePermissionKey,
  type PermissionKey,
  type RolePermissions,
} from '@ruvlora/shared';
import { db } from '../../database';
import { adminUsers, auditLogs, siteSettings } from '../../database/schema';

export const ROLE_PERMISSIONS_SETTING_KEY = 'admin_role_permissions';
const CACHE_TTL_MS = 30_000;

const knownKeys = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((k) => GrantablePermissionKeySchema.safeParse(k).success)
    : value;

/** Drops unknown/owner-only keys (and staff-never keys from the staff list) (e.g. a key removed in a later release) so one stale key doesn't reset the whole row to defaults. */
function sanitize(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const v = value as Record<string, unknown>;
  const people =
    v.people && typeof v.people === 'object' && !Array.isArray(v.people)
      ? Object.fromEntries(
          Object.entries(v.people as Record<string, unknown>).flatMap(([id, p]) =>
            p && typeof p === 'object'
              ? [
                  [
                    id,
                    {
                      allow: knownKeys((p as Record<string, unknown>).allow),
                      deny: knownKeys((p as Record<string, unknown>).deny),
                    },
                  ],
                ]
              : [],
          ),
        )
      : v.people;
  const staff = knownKeys(v.staff);
  return {
    manager: knownKeys(v.manager),
    staff: Array.isArray(staff)
      ? staff.filter((k) => !STAFF_NEVER_PERMISSIONS.includes(k as PermissionKey))
      : staff,
    people,
  };
}

// Grantable keys only require grantable keys, so the cast is safe.
const grantable = (keys: GrantablePermissionKey[]) =>
  withRequires(keys) as GrantablePermissionKey[];

/** Adds prerequisites to role lists and person allows; drops people with no exceptions left. */
export function normalizeRolePermissions(input: RolePermissions): RolePermissions {
  return {
    manager: grantable(input.manager),
    staff: grantable(input.staff),
    people: Object.fromEntries(
      Object.entries(input.people)
        .map(
          ([id, p]) =>
            [id, { allow: grantable(p.allow), deny: [...new Set(p.deny)] }] as [
              string,
              RolePermissions['people'][string],
            ],
        )
        .filter(([, p]) => p.allow.length > 0 || p.deny.length > 0),
    ),
  };
}

const changes = (before: string[], after: string[]) => ({
  added: after.filter((k) => !before.includes(k)),
  removed: before.filter((k) => !after.includes(k)),
});

/** Audit diff: added/removed keys per role, before/after for each person whose exceptions changed. */
export function permissionsDiff(before: RolePermissions, after: RolePermissions) {
  const ids = new Set([...Object.keys(before.people), ...Object.keys(after.people)]);
  return {
    manager: changes(before.manager, after.manager),
    staff: changes(before.staff, after.staff),
    people: Object.fromEntries(
      [...ids]
        .filter((id) => JSON.stringify(before.people[id]) !== JSON.stringify(after.people[id]))
        .map((id) => [id, { before: before.people[id] ?? null, after: after.people[id] ?? null }]),
    ),
  };
}

const defaults = (): RolePermissions => ({
  manager: defaultPermissions('manager') as GrantablePermissionKey[],
  staff: defaultPermissions('staff') as GrantablePermissionKey[],
  people: {},
});

const parseStored = (value: unknown): RolePermissions | null => {
  const parsed = RolePermissionsSchema.safeParse(sanitize(value));
  return parsed.success ? parsed.data : null;
};

@Injectable()
export class PermissionsService {
  private cache: { value: RolePermissions | null; expiresAt: number } | null = null;

  async forAdmin(admin: { id: string; role: AdminRoleValue }): Promise<PermissionKey[]> {
    if (admin.role === 'owner') return effectivePermissions('owner');
    return effectivePermissions(admin.role, await this.settings(), admin.id);
  }

  invalidate(): void {
    this.cache = null;
  }

  /** Owner page data. Reads the row fresh: another server instance may have just saved it. */
  async adminView() {
    this.invalidate();
    const [settings, admins] = await Promise.all([
      this.settings(),
      db
        .select({ id: adminUsers.id, fullName: adminUsers.fullName, role: adminUsers.role })
        .from(adminUsers)
        .where(ne(adminUsers.role, 'owner'))
        .orderBy(asc(adminUsers.fullName)),
    ]);
    const { manager, staff, people } = settings ?? defaults();
    // Deleted or promoted-to-owner people drop out here, so the next save (which rejects them) removes them.
    const ids = new Set(admins.map((a) => a.id));
    const current = Object.fromEntries(Object.entries(people).filter(([id]) => ids.has(id)));
    return { catalog: PERMISSIONS, roles: { manager, staff }, people: current, admins };
  }

  async save(
    input: RolePermissions,
    actor: { id: string; ipAddress: string | null },
  ): Promise<RolePermissions> {
    const after = normalizeRolePermissions(input);
    await db.transaction(async (tx) => {
      const ids = Object.keys(after.people);
      if (ids.length > 0) {
        const found = await tx
          .select({ id: adminUsers.id, role: adminUsers.role })
          .from(adminUsers)
          .where(and(inArray(adminUsers.id, ids), ne(adminUsers.role, 'owner')));
        if (found.length !== ids.length) {
          throw new BadRequestException(
            'Exceptions can only be set for existing managers and staff.',
          );
        }
        if (
          found.some(
            (a) =>
              a.role === 'staff' &&
              after.people[a.id]?.allow.some((k) => STAFF_NEVER_PERMISSIONS.includes(k)),
          )
        ) {
          throw new BadRequestException('Staff can never publish or unpublish products.');
        }
      }
      const [before] = await tx
        .select({ value: siteSettings.valueJson })
        .from(siteSettings)
        .where(eq(siteSettings.key, ROLE_PERMISSIONS_SETTING_KEY))
        .for('update');
      const [saved] = await tx
        .insert(siteSettings)
        .values({ key: ROLE_PERMISSIONS_SETTING_KEY, valueJson: after, updatedBy: actor.id })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: { valueJson: after, updatedBy: actor.id, updatedAt: new Date() },
        })
        .returning({ id: siteSettings.id });
      await tx.insert(auditLogs).values({
        adminId: actor.id,
        action: 'admin_permissions.update',
        entity: 'site_settings',
        entityId: saved?.id ?? null,
        diffJson: permissionsDiff(parseStored(before?.value) ?? defaults(), after),
        ipAddress: actor.ipAddress?.slice(0, 45) ?? null,
      });
    });
    this.invalidate();
    return after;
  }

  /** Saved role permissions, or null (= defaults) when missing or corrupt. */
  private async settings(): Promise<RolePermissions | null> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.value;
    const [row] = await db
      .select({ value: siteSettings.valueJson })
      .from(siteSettings)
      .where(eq(siteSettings.key, ROLE_PERMISSIONS_SETTING_KEY))
      .limit(1);
    const value = parseStored(row?.value);
    this.cache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
    return value;
  }
}
