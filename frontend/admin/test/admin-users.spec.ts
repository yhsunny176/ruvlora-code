import { afterEach, describe, expect, it, vi } from 'vitest';
import * as queryClient from '@/lib/query-client';
import { defaultPermissions } from '@ruvlora/shared';
import { getVisibleSidebarSections } from '@/components/layout/nav-config';
import { listAdminUsers, runAdminUserAction, updateAdminUser } from '@/lib/admin-users-client';

const hrefs = (role: 'owner' | 'manager' | 'staff') =>
  getVisibleSidebarSections(defaultPermissions(role)).flatMap((s) => s.items.map((i) => i.href));

const admin = {
  id: '123e4567-e89b-12d3-a456-426614174001',
  email: 'staff@ruvlora.test',
  fullName: 'Staff One',
  role: 'staff',
  isActive: true,
  mfaEnabled: true,
  mfaEnrolled: false,
  lastLoginAt: null,
  createdAt: '2026-12-09T10:00:00.000Z',
};

describe('Admin Users page wiring', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the Admin Users link to the owner only', () => {
    expect(hrefs('owner')).toContain('/admin-users');
    expect(hrefs('manager')).not.toContain('/admin-users');
    expect(hrefs('staff')).not.toContain('/admin-users');
  });

  it('parses the admin list and rejects an unexpected shape', async () => {
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValueOnce({ items: [admin] });
    await expect(listAdminUsers()).resolves.toEqual([admin]);
    vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValueOnce({
      items: [{ ...admin, role: 'superuser' }],
    });
    await expect(listAdminUsers()).rejects.toThrow(/unexpected format/);
  });

  it('sends changes and actions to the right endpoints with an encoded id', async () => {
    const fetchSpy = vi.spyOn(queryClient, 'adminApiFetch').mockResolvedValue({});
    await updateAdminUser(admin.id, { isActive: false });
    await runAdminUserAction(admin.id, 'reset-mfa');
    await runAdminUserAction(admin.id, 'delete');
    expect(fetchSpy.mock.calls[0]).toEqual([
      `/admin/users/${admin.id}`,
      { method: 'PATCH', body: JSON.stringify({ isActive: false }) },
    ]);
    expect(fetchSpy.mock.calls[1]).toEqual([
      `/admin/users/${admin.id}/reset-mfa`,
      { method: 'POST' },
    ]);
    expect(fetchSpy.mock.calls[2]).toEqual([`/admin/users/${admin.id}`, { method: 'DELETE' }]);
  });
});
