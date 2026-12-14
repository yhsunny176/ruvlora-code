'use client';

import { useQuery } from '@tanstack/react-query';
import { defaultPermissions, type PermissionKey } from '@ruvlora/shared';
import {
  fetchCurrentAdmin,
  isAdminAuthApiConfigured,
  type AdminRole,
  type AdminSessionUser,
} from '@/lib/auth-client';

const PREVIEW_ADMIN: AdminSessionUser = {
  id: 'preview-owner',
  email: 'owner@ruvlora.com',
  fullName: 'Ruvlora Owner',
  role: 'owner',
  mfaVerified: true,
  mfaEnrolledAt: null,
};

export interface UseAdminSessionResult {
  admin: AdminSessionUser | null;
  role: AdminRole;
  /** Resolved keys from `/me`; role defaults when the API omits them. */
  permissions: readonly PermissionKey[];
  isLoading: boolean;
  isReadOnly: boolean;
  isPreviewMode: boolean;
}

/**
 * Resolves the signed-in admin identity and RBAC role via `GET /admin/auth/me`.
 * Falls back to preview owner metadata only when no backend API URL is configured.
 */
export function useAdminSession(): UseAdminSessionResult {
  const apiConfigured = isAdminAuthApiConfigured();

  const query = useQuery({
    queryKey: ['admin', 'me'],
    queryFn: () => fetchCurrentAdmin(),
    enabled: apiConfigured,
    staleTime: 60_000,
    retry: false,
  });

  if (!apiConfigured) {
    return {
      admin: PREVIEW_ADMIN,
      role: PREVIEW_ADMIN.role,
      permissions: defaultPermissions('owner'),
      isLoading: false,
      isReadOnly: false,
      isPreviewMode: true,
    };
  }

  const admin = query.data ?? null;
  const role: AdminRole = admin?.role ?? 'staff';

  return {
    admin,
    role,
    permissions: (admin?.permissions as PermissionKey[] | undefined) ?? defaultPermissions(role),
    isLoading: query.isLoading,
    isReadOnly: role === 'staff',
    isPreviewMode: false,
  };
}

/** Whether the signed-in admin holds this permission key. */
export function useCan(key: PermissionKey): boolean {
  return useAdminSession().permissions.includes(key);
}
