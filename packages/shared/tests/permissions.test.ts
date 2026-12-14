import { describe, it, expect } from 'vitest';
import {
  OWNER_ONLY_PERMISSIONS,
  PERMISSIONS,
  RolePermissionsSchema,
  defaultPermissions,
  effectivePermissions,
  withRequires,
  type PermissionKey,
} from '../src';

const adminId = '123e4567-e89b-12d3-a456-426614174000';
const sorted = (keys: Iterable<string>) => [...keys].sort();

// Pinned to today's @Roles per route (2026-12-10) plus owner decisions: fraudCheck.lookup on for Staff, products.costPrice off for Staff (2026-12-14).
const TODAY: Record<'manager' | 'staff', PermissionKey[]> = {
  staff: [
    'dashboard.view',
    'orders.view',
    'orders.create',
    'orders.edit',
    'orders.status',
    'orders.trash',
    'orders.delete',
    'products.view',
    'inventory.view',
    'media.view',
    'coupons.view',
    'coupons.edit',
    'fraudCheck.order',
    'fraudCheck.lookup',
    'reports.view',
    'deliveryZones.view',
    'redirects.view',
  ],
  manager: [],
};
TODAY.manager = [
  ...TODAY.staff,
  'dashboard.revenue',
  'products.costPrice',
  'products.edit',
  'products.import',
  'brands.edit',
  'inventory.adjust',
  'media.edit',
  'customers.view',
  'customers.edit',
  'blocklist.manage',
  'fraudCheck.settingsView',
  'banners.manage',
  'pages.manage',
  'reviews.manage',
  'deliveryZones.edit',
  'settings.view',
  'settings.edit',
  'redirects.edit',
];

describe('permission catalog', () => {
  it('has unique keys and every requires points at a known key', () => {
    const keys = PERMISSIONS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of PERMISSIONS) for (const r of p.requires) expect(keys).toContain(r);
  });

  it('defaults reproduce today’s role access', () => {
    expect(sorted(defaultPermissions('staff'))).toEqual(sorted(TODAY.staff));
    expect(sorted(defaultPermissions('manager'))).toEqual(sorted(TODAY.manager));
    expect(sorted(defaultPermissions('owner'))).toEqual(sorted(PERMISSIONS.map((p) => p.key)));
  });

  it('owner-only keys are never a role default', () => {
    for (const key of OWNER_ONLY_PERMISSIONS) {
      expect(defaultPermissions('manager')).not.toContain(key);
      expect(defaultPermissions('staff')).not.toContain(key);
    }
  });
});

describe('withRequires', () => {
  it('adds missing prerequisites', () => {
    expect(sorted(withRequires(['orders.edit']))).toEqual(['orders.edit', 'orders.view']);
  });
});

describe('RolePermissionsSchema', () => {
  it('accepts role lists and per-person exceptions', () => {
    const parsed = RolePermissionsSchema.parse({
      manager: ['orders.view'],
      staff: [],
      people: { [adminId]: { allow: ['orders.edit'], deny: [] } },
    });
    expect(parsed.people[adminId]?.allow).toEqual(['orders.edit']);
  });

  it('rejects unknown keys', () => {
    expect(
      RolePermissionsSchema.safeParse({ manager: ['orders.fly'], staff: [], people: {} }).success,
    ).toBe(false);
  });

  it('rejects owner-only keys for roles and people', () => {
    expect(
      RolePermissionsSchema.safeParse({ manager: ['adminUsers.manage'], staff: [], people: {} })
        .success,
    ).toBe(false);
    expect(
      RolePermissionsSchema.safeParse({
        manager: [],
        staff: [],
        people: { [adminId]: { allow: ['permissions.manage'], deny: [] } },
      }).success,
    ).toBe(false);
  });
});

describe('effectivePermissions', () => {
  it('uses defaults when nothing is saved', () => {
    expect(sorted(effectivePermissions('staff'))).toEqual(sorted(TODAY.staff));
  });

  it('owner always gets every key, whatever is saved', () => {
    const all = sorted(PERMISSIONS.map((p) => p.key));
    expect(sorted(effectivePermissions('owner', { manager: [], staff: [], people: {} }))).toEqual(
      all,
    );
  });

  it('applies role list + person allow − person deny, keeping prerequisites', () => {
    const settings = {
      manager: [],
      staff: ['orders.view', 'coupons.view'] as PermissionKey[],
      people: {
        [adminId]: {
          allow: ['orders.edit'] as PermissionKey[],
          deny: ['coupons.view'] as PermissionKey[],
        },
      },
    };
    expect(sorted(effectivePermissions('staff', settings, adminId))).toEqual([
      'orders.edit',
      'orders.view',
    ]);
    expect(sorted(effectivePermissions('staff', settings, 'someone-else'))).toEqual([
      'coupons.view',
      'orders.view',
    ]);
  });

  it('denying a prerequisite also removes what depends on it', () => {
    const settings = {
      manager: ['orders.view', 'orders.edit'] as PermissionKey[],
      staff: [],
      people: { [adminId]: { allow: [], deny: ['orders.view'] as PermissionKey[] } },
    };
    expect(effectivePermissions('manager', settings, adminId)).toEqual([]);
  });
});
