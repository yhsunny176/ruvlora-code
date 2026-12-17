import { z } from 'zod';
import type { AdminRoleValue } from './admin-users';

type GrantableRole = 'manager' | 'staff';

const S: GrantableRole[] = ['manager', 'staff'];
const M: GrantableRole[] = ['manager'];
const OWNER: GrantableRole[] = [];

/**
 * Every admin permission. `defaultRoles` mirrors the `@Roles` on each route as of 2026-12-10
 * (plus owner decision: Fraud Checker lookup on for Staff). `ownerOnly` keys can never be granted.
 */
export const PERMISSIONS = [
  {
    key: 'dashboard.view',
    group: 'Dashboard',
    label: 'View dashboard',
    help: 'Order counts and recent activity.',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'dashboard.revenue',
    group: 'Dashboard',
    label: 'See revenue on dashboard',
    help: 'Revenue figures on the dashboard cards.',
    requires: ['dashboard.view'],
    defaultRoles: M,
  },

  {
    key: 'orders.view',
    group: 'Orders',
    label: 'View orders',
    help: 'Order list, details and customer/product lookups.',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'orders.create',
    group: 'Orders',
    label: 'Create manual orders',
    help: 'Phone, Facebook and walk-in orders.',
    requires: ['orders.view'],
    defaultRoles: S,
  },
  {
    key: 'orders.edit',
    group: 'Orders',
    label: 'Edit orders',
    help: 'Customer details, items and notes.',
    requires: ['orders.view'],
    defaultRoles: S,
  },
  {
    key: 'orders.status',
    group: 'Orders',
    label: 'Change order status',
    help: 'Confirm, ship, deliver, cancel, return.',
    requires: ['orders.view'],
    defaultRoles: S,
  },
  {
    key: 'orders.trash',
    group: 'Orders',
    label: 'Move orders to trash and restore',
    help: '',
    requires: ['orders.view'],
    defaultRoles: S,
  },
  {
    key: 'orders.delete',
    group: 'Orders',
    label: 'Delete orders permanently',
    help: 'Includes emptying the trash.',
    requires: ['orders.trash'],
    defaultRoles: S,
  },
  {
    key: 'orders.blocklistOverride',
    group: 'Orders',
    label: 'Place orders for blocked phones',
    help: 'Needs a reason; kept in order history.',
    requires: ['orders.create'],
    defaultRoles: OWNER,
    ownerOnly: true,
  },

  {
    key: 'products.view',
    group: 'Catalog',
    label: 'View products and brands',
    help: '',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'products.costPrice',
    group: 'Catalog',
    label: 'See purchase price',
    help: 'Purchase price on products and variants.',
    requires: ['products.view'],
    defaultRoles: M, // owner decision 2026-12-14: staff see selling price only
  },
  {
    key: 'products.edit',
    group: 'Catalog',
    label: 'Create, edit and delete products',
    help: 'Changes to a live product go live at once.',
    requires: ['products.view'],
    defaultRoles: M,
  },
  {
    key: 'products.publish',
    group: 'Catalog',
    label: 'Publish and unpublish products',
    help: 'Includes bulk publish from the list.',
    requires: ['products.edit'],
    defaultRoles: M,
    staffNever: true, // owner rule 2026-12-15
  },
  {
    key: 'products.import',
    group: 'Catalog',
    label: 'Import products from CSV',
    help: '',
    requires: ['products.edit'],
    defaultRoles: M,
  },
  {
    key: 'brands.edit',
    group: 'Catalog',
    label: 'Create, edit and delete brands',
    help: '',
    requires: ['products.view'],
    defaultRoles: M,
  },
  {
    key: 'inventory.view',
    group: 'Catalog',
    label: 'View stock and stock history',
    help: '',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'inventory.adjust',
    group: 'Catalog',
    label: 'Adjust stock',
    help: '',
    requires: ['inventory.view'],
    defaultRoles: M,
  },
  {
    key: 'reviews.manage',
    group: 'Catalog',
    label: 'Manage reviews',
    help: 'Approve, hide, add and delete reviews.',
    requires: [],
    defaultRoles: M,
  },

  {
    key: 'customers.view',
    group: 'Customers',
    label: 'View customers',
    help: '',
    requires: [],
    defaultRoles: M,
  },
  {
    key: 'customers.edit',
    group: 'Customers',
    label: 'Edit, merge, block and delete customers',
    help: '',
    requires: ['customers.view'],
    defaultRoles: M,
  },
  {
    key: 'blocklist.manage',
    group: 'Customers',
    label: 'Manage blocklist',
    help: 'View, add and remove blocked phones.',
    requires: [],
    defaultRoles: M,
  },
  {
    key: 'fraudCheck.order',
    group: 'Customers',
    label: 'Run fraud check on an order',
    help: '',
    requires: ['orders.view'],
    defaultRoles: S,
  },
  {
    key: 'fraudCheck.lookup',
    group: 'Customers',
    label: 'Use Fraud Checker',
    help: 'Look up any phone number.',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'fraudCheck.settingsView',
    group: 'Customers',
    label: 'View fraud-check settings',
    help: '',
    requires: [],
    defaultRoles: M,
  },
  {
    key: 'fraudCheck.settings',
    group: 'Customers',
    label: 'Change fraud-check API keys',
    help: '',
    requires: ['fraudCheck.settingsView'],
    defaultRoles: OWNER,
    ownerOnly: true,
  },

  {
    key: 'coupons.view',
    group: 'Marketing',
    label: 'View coupons',
    help: '',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'coupons.edit',
    group: 'Marketing',
    label: 'Create, edit and delete coupons',
    help: '',
    requires: ['coupons.view'],
    defaultRoles: S,
  },
  {
    key: 'banners.manage',
    group: 'Marketing',
    label: 'Manage banners',
    help: '',
    requires: [],
    defaultRoles: M,
  },

  {
    key: 'reports.view',
    group: 'Reports',
    label: 'View sales report',
    help: 'Includes CSV export.',
    requires: [],
    defaultRoles: S,
  },

  {
    key: 'media.view',
    group: 'Content',
    label: 'View media library',
    help: '',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'media.edit',
    group: 'Content',
    label: 'Upload, edit and delete media',
    help: '',
    requires: ['media.view'],
    defaultRoles: M,
  },
  {
    key: 'pages.manage',
    group: 'Content',
    label: 'Manage pages',
    help: 'Policy and info pages.',
    requires: [],
    defaultRoles: M,
  },

  {
    key: 'deliveryZones.view',
    group: 'Settings',
    label: 'View delivery zones',
    help: '',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'deliveryZones.edit',
    group: 'Settings',
    label: 'Edit delivery zones',
    help: '',
    requires: ['deliveryZones.view'],
    defaultRoles: M,
  },
  {
    key: 'settings.view',
    group: 'Settings',
    label: 'View store settings',
    help: '',
    requires: [],
    defaultRoles: M,
  },
  {
    key: 'settings.edit',
    group: 'Settings',
    label: 'Edit store settings',
    help: '',
    requires: ['settings.view'],
    defaultRoles: M,
  },
  {
    key: 'redirects.view',
    group: 'Settings',
    label: 'View redirects',
    help: '',
    requires: [],
    defaultRoles: S,
  },
  {
    key: 'redirects.edit',
    group: 'Settings',
    label: 'Edit redirects',
    help: '',
    requires: ['redirects.view'],
    defaultRoles: M,
  },

  {
    key: 'adminUsers.manage',
    group: 'System',
    label: 'Manage admin users',
    help: '',
    requires: [],
    defaultRoles: OWNER,
    ownerOnly: true,
  },
  {
    key: 'permissions.manage',
    group: 'System',
    label: 'Manage roles and permissions',
    help: '',
    requires: [],
    defaultRoles: OWNER,
    ownerOnly: true,
  },
] as const satisfies readonly {
  key: string;
  group: string;
  label: string;
  help: string;
  requires: readonly string[];
  defaultRoles: readonly GrantableRole[];
  ownerOnly?: true;
  /** Can be granted to managers, never to staff (role list or person allow). */
  staffNever?: true;
}[];

export type PermissionKey = (typeof PERMISSIONS)[number]['key'];
export type GrantablePermissionKey = Exclude<
  PermissionKey,
  Extract<(typeof PERMISSIONS)[number], { ownerOnly: true }>['key']
>;

const ALL_KEYS = PERMISSIONS.map((p) => p.key);
const BY_KEY = new Map<PermissionKey, (typeof PERMISSIONS)[number]>(
  PERMISSIONS.map((p) => [p.key, p]),
);

export const OWNER_ONLY_PERMISSIONS = PERMISSIONS.filter((p) => 'ownerOnly' in p).map(
  (p) => p.key,
) as PermissionKey[];

const GRANTABLE_KEYS = ALL_KEYS.filter(
  (k) => !OWNER_ONLY_PERMISSIONS.includes(k),
) as GrantablePermissionKey[];

export const GrantablePermissionKeySchema = z.enum(
  GRANTABLE_KEYS as [GrantablePermissionKey, ...GrantablePermissionKey[]],
);
const KeyList = z.array(GrantablePermissionKeySchema).max(ALL_KEYS.length);

export const STAFF_NEVER_PERMISSIONS = PERMISSIONS.filter((p) => 'staffNever' in p).map(
  (p) => p.key,
) as PermissionKey[];

/** Stored in site_settings `admin_role_permissions`. Owner is not in here: owner always has every key. */
export const RolePermissionsSchema = z.object({
  manager: KeyList,
  staff: KeyList.refine((keys) => !keys.some((k) => STAFF_NEVER_PERMISSIONS.includes(k)), {
    message: 'Staff can never publish or unpublish products.',
  }),
  people: z.record(z.string().uuid(), z.object({ allow: KeyList, deny: KeyList })),
});
export type RolePermissions = z.infer<typeof RolePermissionsSchema>;

/** Adds every prerequisite (transitively) of the given keys. */
export function withRequires(keys: Iterable<PermissionKey>): PermissionKey[] {
  const out = new Set<PermissionKey>();
  const add = (k: PermissionKey) => {
    if (out.has(k)) return;
    out.add(k);
    BY_KEY.get(k)?.requires.forEach(add);
  };
  for (const k of keys) add(k);
  return [...out];
}

export function defaultPermissions(role: AdminRoleValue): PermissionKey[] {
  if (role === 'owner') return [...ALL_KEYS];
  return PERMISSIONS.filter((p) => (p.defaultRoles as readonly string[]).includes(role)).map(
    (p) => p.key,
  );
}

/** Role list (saved or default) + the person's allows − their denies. A key whose prerequisite is gone is dropped too. */
export function effectivePermissions(
  role: AdminRoleValue,
  settings?: RolePermissions | null,
  adminId?: string,
): PermissionKey[] {
  if (role === 'owner') return [...ALL_KEYS];
  const person = adminId ? settings?.people[adminId] : undefined;
  const granted = new Set(
    withRequires([
      ...(settings ? settings[role] : defaultPermissions(role)),
      ...(person?.allow ?? []),
    ]),
  );
  for (const k of person?.deny ?? []) granted.delete(k);
  if (role === 'staff') for (const k of STAFF_NEVER_PERMISSIONS) granted.delete(k);
  let changed = true;
  while (changed) {
    changed = false;
    for (const k of granted) {
      if (BY_KEY.get(k)?.requires.some((r) => !granted.has(r))) {
        granted.delete(k);
        changed = true;
      }
    }
  }
  return [...granted];
}
