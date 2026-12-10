import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import {
  effectivePermissions,
  GrantablePermissionKeySchema,
  RolePermissionsSchema,
  type AdminRoleValue,
  type PermissionKey,
  type RolePermissions,
} from '@ruvlora/shared';
import { db } from '../../database';
import { siteSettings } from '../../database/schema';

export const ROLE_PERMISSIONS_SETTING_KEY = 'admin_role_permissions';
const CACHE_TTL_MS = 30_000;

const knownKeys = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((k) => GrantablePermissionKeySchema.safeParse(k).success)
    : value;

/** Drops unknown/owner-only keys (e.g. a key removed in a later release) so one stale key doesn't reset the whole row to defaults. */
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
  return { manager: knownKeys(v.manager), staff: knownKeys(v.staff), people };
}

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

  /** Saved role permissions, or null (= defaults) when missing or corrupt. */
  private async settings(): Promise<RolePermissions | null> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.value;
    const [row] = await db
      .select({ value: siteSettings.valueJson })
      .from(siteSettings)
      .where(eq(siteSettings.key, ROLE_PERMISSIONS_SETTING_KEY))
      .limit(1);
    const parsed = RolePermissionsSchema.safeParse(sanitize(row?.value));
    const value = parsed.success ? parsed.data : null;
    this.cache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
    return value;
  }
}
