import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PermissionsMatrix } from '@/components/permissions/permissions-matrix';
import { defaultPermissions, type RolePermissions } from '@ruvlora/shared';
import * as queryClient from '@/lib/query-client';
import {
  getRolePermissions,
  resetPerson,
  samePermissions,
  saveRolePermissions,
  togglePermission,
  togglePersonPermission,
} from '@/lib/permissions-client';

const PERSON = {
  id: '11111111-1111-4111-8111-111111111111',
  fullName: 'Rina',
  role: 'staff' as const,
};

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

describe('samePermissions', () => {
  it('ignores key order and compares both roles and people', () => {
    const a = settings();
    expect(samePermissions(a, { ...a, staff: [...a.staff].reverse() })).toBe(true);
    expect(samePermissions(a, { ...a, staff: a.staff.slice(1) })).toBe(false);
    const withPerson = togglePersonPermission(a, PERSON, 'customers.view', true);
    expect(samePermissions(a, withPerson)).toBe(false);
    expect(samePermissions(withPerson, { ...withPerson })).toBe(true);
  });
});

describe('togglePersonPermission', () => {
  it('ticking a key the role lacks saves an allow (with prerequisites)', () => {
    const s = togglePersonPermission(settings(), PERSON, 'customers.edit', true);
    expect(s.people[PERSON.id]?.allow.sort()).toEqual(['customers.edit', 'customers.view']);
    expect(s.people[PERSON.id]?.deny).toEqual([]);
    expect(s.staff).toEqual(settings().staff);
  });

  it('unticking a role key saves a deny for it and its dependents', () => {
    const s = togglePersonPermission(settings(), PERSON, 'orders.trash', false);
    expect(s.people[PERSON.id]?.deny.sort()).toEqual(['orders.delete', 'orders.trash']);
  });

  it('ticking back to the role list removes the person entry', () => {
    const on = togglePersonPermission(settings(), PERSON, 'customers.view', true);
    expect(togglePersonPermission(on, PERSON, 'customers.view', false).people).toEqual({});
  });

  it('resetPerson clears only that person', () => {
    const other = { ...PERSON, id: '22222222-2222-4222-8222-222222222222' };
    let s = togglePersonPermission(settings(), PERSON, 'customers.view', true);
    s = togglePersonPermission(s, other, 'customers.view', true);
    expect(Object.keys(resetPerson(s, PERSON.id).people)).toEqual([other.id]);
  });
});

describe('permissions client', () => {
  afterEach(() => vi.restoreAllMocks());

  it('parses the GET response into role lists + people and the admins list', async () => {
    const s = settings();
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({
      catalog: [],
      roles: { manager: s.manager, staff: s.staff },
      people: {},
      admins: [PERSON],
    });
    await expect(getRolePermissions()).resolves.toEqual({ settings: s, admins: [PERSON] });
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

  it('locks products.publish for staff only, with a reason', () => {
    expect(html).toContain('aria-label="Staff: Publish and unpublish products (not for staff)"');
    expect(html).not.toContain('aria-label="Staff: Publish and unpublish products"');
    expect(html).toMatch(/aria-label="Manager: Publish and unpublish products" checked=""/);
    expect(html).toContain('Owners and managers only: staff can never publish.');
  });

  it('shows prerequisites inline', () => {
    expect(html).toContain('Needs: Move orders to trash and restore');
  });
});

describe('PermissionsMatrix person view', () => {
  const s = togglePersonPermission(settings(), PERSON, 'products.costPrice', true);
  const html = renderToStaticMarkup(
    <PermissionsMatrix value={s} person={PERSON} onToggle={() => undefined} />,
  );

  it('shows the role read-only next to the person’s own checkboxes', () => {
    expect(html).toContain('aria-label="Staff role: See purchase price (off)"');
    expect(html).toMatch(/aria-label="Rina: See purchase price" checked=""/);
    expect(html).toMatch(/aria-label="Rina: View orders" checked=""/);
    expect(html).not.toContain('aria-label="Manager: ');
  });

  it('marks only rows that differ from the role', () => {
    expect(html.match(/Differs from Staff role/g)).toHaveLength(1);
  });

  it('keeps owner-only rows locked for a person', () => {
    expect(html).toContain('aria-label="Rina: Manage admin users (owner only)"');
  });

  it('locks products.publish for a staff member but not for a manager', () => {
    expect(html).toContain('aria-label="Rina: Publish and unpublish products (not for staff)"');
    const manager = renderToStaticMarkup(
      <PermissionsMatrix
        value={settings()}
        person={{ ...PERSON, fullName: 'Karim', role: 'manager' }}
        onToggle={() => undefined}
      />,
    );
    expect(manager).toMatch(/aria-label="Karim: Publish and unpublish products" checked=""/);
  });
});
