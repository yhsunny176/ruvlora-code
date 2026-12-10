import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PermissionsMatrix } from '@/components/permissions/permissions-matrix';
import { defaultPermissions, type RolePermissions } from '@ruvlora/shared';
import * as queryClient from '@/lib/query-client';
import {
  getRolePermissions,
  sameRoleLists,
  saveRolePermissions,
  togglePermission,
} from '@/lib/permissions-client';

const settings = (): RolePermissions => ({
  manager: defaultPermissions('manager') as RolePermissions['manager'],
  staff: defaultPermissions('staff') as RolePermissions['staff'],
  people: {},
});

describe('togglePermission', () => {
  it('ticking a key also ticks its prerequisites (transitively)', () => {
    expect(togglePermission([], 'orders.delete', true).sort()).toEqual(
      ['orders.delete', 'orders.trash', 'orders.view'].sort(),
    );
  });

  it('unticking a prerequisite unticks every key that needs it', () => {
    const keys = togglePermission(
      [
        'orders.view',
        'orders.trash',
        'orders.delete',
        'orders.edit',
        'fraudCheck.order',
        'coupons.view',
      ],
      'orders.view',
      false,
    );
    expect(keys).toEqual(['coupons.view']);
  });

  it('unticking a leaf key leaves its prerequisites alone', () => {
    expect(togglePermission(['orders.view', 'orders.edit'], 'orders.edit', false)).toEqual([
      'orders.view',
    ]);
  });
});

describe('sameRoleLists', () => {
  it('ignores key order and compares both roles', () => {
    const a = settings();
    expect(sameRoleLists(a, { ...a, staff: [...a.staff].reverse() })).toBe(true);
    expect(sameRoleLists(a, { ...a, staff: a.staff.slice(1) })).toBe(false);
  });
});

describe('permissions client', () => {
  afterEach(() => vi.restoreAllMocks());

  it('parses the GET response into role lists + people', async () => {
    const s = settings();
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({
      catalog: [],
      roles: { manager: s.manager, staff: s.staff },
      people: {},
      admins: [],
    });
    await expect(getRolePermissions()).resolves.toEqual(s);
  });

  it('rejects owner-only or unknown keys from the server', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({
      roles: { manager: ['permissions.manage'], staff: [] },
      people: {},
    });
    await expect(getRolePermissions()).rejects.toThrow('unexpected format');
  });

  it('PUTs the whole settings object', async () => {
    const spy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue(undefined);
    const s = settings();
    await saveRolePermissions(s);
    expect(spy).toHaveBeenCalledWith('/admin/permissions', {
      method: 'PUT',
      body: JSON.stringify(s),
    });
  });
});

describe('PermissionsMatrix', () => {
  const html = renderToStaticMarkup(
    <PermissionsMatrix value={settings()} onToggle={() => undefined} />,
  );

  it('labels each checkbox with role and permission', () => {
    expect(html).toContain('aria-label="Staff: Create manual orders"');
    expect(html).toContain('aria-label="Manager: Adjust stock"');
  });

  it('reflects the saved ticks', () => {
    expect(html).toMatch(/aria-label="Manager: Adjust stock" checked=""/);
    expect(html).not.toMatch(/aria-label="Staff: Adjust stock" checked=""/);
  });

  it('locks owner-only rows with a reason and no checkbox', () => {
    expect(html).toContain('aria-label="Staff: Manage admin users (owner only)"');
    expect(html).not.toContain('aria-label="Staff: Manage admin users"');
    expect(html).toContain('Owner only: this can’t be given to anyone else.');
  });

  it('shows prerequisites inline', () => {
    expect(html).toContain('Needs: Move orders to trash and restore');
  });
});
