import {
  AdminUserListItemSchema,
  type AdminRoleValue,
  type AdminUserCreate,
  type AdminUserListItem,
  type AdminUserUpdate,
} from '@ruvlora/shared';
import { adminApiFetch } from './query-client';

export const adminUserKeys = { all: ['admin-users'] as const };

export const ADMIN_ROLE_LABELS: Record<AdminRoleValue, string> = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
};

/** What each role can do, shown next to the role picker. */
export const ADMIN_ROLE_HELP: Record<AdminRoleValue, string> = {
  owner: 'Everything, including Settings and Admin Users.',
  manager: 'Everything except Settings and Admin Users.',
  staff:
    'Orders, coupons, the product list, brands, inventory and images. Cannot add products, see customers or edit website content.',
};

export async function listAdminUsers(): Promise<AdminUserListItem[]> {
  const data = await adminApiFetch<{ items?: unknown }>('/admin/users');
  const parsed = AdminUserListItemSchema.array().safeParse(data?.items);
  if (!parsed.success) throw new Error('The server sent the admin list in an unexpected format.');
  return parsed.data;
}

export async function createAdminUser(
  input: AdminUserCreate,
): Promise<{ id: string; emailSent: boolean }> {
  return adminApiFetch('/admin/users', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateAdminUser(id: string, input: AdminUserUpdate): Promise<void> {
  await adminApiFetch(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export type AdminUserAction = 'reset-mfa' | 'sign-out' | 'password-link' | 'delete';

export async function runAdminUserAction(
  id: string,
  action: AdminUserAction,
): Promise<{ emailSent?: boolean }> {
  if (action === 'delete') {
    return adminApiFetch(`/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }
  return adminApiFetch(`/admin/users/${encodeURIComponent(id)}/${action}`, { method: 'POST' });
}
