export type AdminRole = 'owner' | 'manager' | 'staff';

export interface AdminSessionUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  /** This session passed a two-factor check (code or remembered device). */
  mfaVerified: boolean;
  /** The admin's own setting; false = password-only sign-in. Older APIs omit it (treat as on). */
  mfaEnabled?: boolean | undefined;
  mfaEnrolledAt: string | null;
  /** Browsers that skip the code step ("Remember this device"); only from `/admin/auth/me`. */
  trustedDeviceCount?: number | undefined;
  /** Resolved permission keys; only from `/admin/auth/me`. Older APIs omit it. */
  permissions?: string[] | undefined;
}

export interface AdminMfaEnrollmentPayload {
  secret: string;
  manualSetupCode: string;
  otpauthUri: string;
  issuer: string;
  accountEmail: string;
}

export interface AdminAuthRequestOptions {
  baseUrl?: string | undefined;
  signal?: AbortSignal | undefined;
}

export class AdminAuthApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly retryAfterSeconds?: number | undefined;

  constructor(params: {
    statusCode: number;
    code?: string | undefined;
    message: string;
    retryAfterSeconds?: number | undefined;
  }) {
    super(params.message);
    this.name = 'AdminAuthApiError';
    this.statusCode = params.statusCode;
    this.code = params.code ?? `HTTP_${params.statusCode}`;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export function isAdminAuthApiConfigured(explicitBaseUrl?: string): boolean {
  const candidate =
    explicitBaseUrl !== undefined ? explicitBaseUrl : process.env.NEXT_PUBLIC_API_URL || '';
  return candidate.trim().length > 0;
}

export function resolveAdminAuthApiUrl(path: string, explicitBaseUrl?: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  if (explicitBaseUrl !== undefined) {
    const cleanBase = explicitBaseUrl.trim().replace(/\/+$/, '');
    return `${cleanBase}${normalizedPath}`;
  }

  const configured = (process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  if (!configured) {
    return `/api/v1${normalizedPath}`;
  }

  if (typeof window !== 'undefined') {
    return `/api/v1${normalizedPath}`;
  }

  return `${configured}${normalizedPath}`;
}

async function requestAdminAuthJson<T>(
  path: string,
  init: {
    method: 'GET' | 'POST';
    body?: unknown;
  },
  options?: AdminAuthRequestOptions,
): Promise<T> {
  const url = resolveAdminAuthApiUrl(path, options?.baseUrl);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (init.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method: init.method,
    credentials: 'include',
    headers,
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    ...(options?.signal ? { signal: options.signal } : {}),
  });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    throw new AdminAuthApiError({
      statusCode: response.status,
      code: typeof payload['code'] === 'string' ? payload['code'] : undefined,
      message:
        typeof payload['message'] === 'string'
          ? payload['message']
          : 'Unable to complete Operations Desk authentication request.',
      retryAfterSeconds:
        typeof payload['retryAfterSeconds'] === 'number' ? payload['retryAfterSeconds'] : undefined,
    });
  }

  return payload as T;
}

export async function loginAdmin(
  input: {
    email: string;
    password: string;
    rememberMe: boolean;
    turnstileToken?: string | undefined;
  },
  options?: AdminAuthRequestOptions,
): Promise<{ mfaRequired: boolean; enrollmentRequired: boolean; admin?: AdminSessionUser }> {
  return requestAdminAuthJson(
    '/admin/auth/login',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

export async function enrollAdminMfa(
  options?: AdminAuthRequestOptions,
): Promise<AdminMfaEnrollmentPayload> {
  return requestAdminAuthJson(
    '/admin/auth/mfa/enroll',
    {
      method: 'POST',
      body: {},
    },
    options,
  );
}

export async function verifyAdminMfa(
  input: { code: string; rememberDevice?: boolean | undefined },
  options?: AdminAuthRequestOptions,
): Promise<{ admin: AdminSessionUser }> {
  return requestAdminAuthJson(
    '/admin/auth/mfa/verify',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

/** Account page: turn two-factor off (needs the current password). */
export async function disableAdminMfa(
  input: { password: string },
  options?: AdminAuthRequestOptions,
): Promise<{ admin: AdminSessionUser }> {
  return requestAdminAuthJson('/admin/auth/mfa/disable', { method: 'POST', body: input }, options);
}

/** Account page: new authenticator secret for turning two-factor on. */
export async function setupAdminMfa(
  options?: AdminAuthRequestOptions,
): Promise<AdminMfaEnrollmentPayload> {
  return requestAdminAuthJson('/admin/auth/mfa/setup', { method: 'POST', body: {} }, options);
}

/** Account page: confirm the first code to turn two-factor on. */
export async function enableAdminMfa(
  input: { code: string },
  options?: AdminAuthRequestOptions,
): Promise<{ admin: AdminSessionUser }> {
  return requestAdminAuthJson('/admin/auth/mfa/enable', { method: 'POST', body: input }, options);
}

/** Account page: forget every browser that skips the code step. */
export async function revokeAdminTrustedDevices(
  options?: AdminAuthRequestOptions,
): Promise<{ revokedCount: number }> {
  return requestAdminAuthJson(
    '/admin/auth/trusted-devices/revoke',
    { method: 'POST', body: {} },
    options,
  );
}

export async function refreshAdminSession(
  options?: AdminAuthRequestOptions,
): Promise<{ authenticated: boolean }> {
  return requestAdminAuthJson('/admin/auth/refresh', { method: 'POST' }, options);
}

export async function logoutAdmin(
  options?: AdminAuthRequestOptions,
): Promise<{ loggedOut: boolean }> {
  return requestAdminAuthJson('/admin/auth/logout', { method: 'POST' }, options);
}

export async function logoutAllAdminSessions(
  options?: AdminAuthRequestOptions,
): Promise<{ loggedOut: boolean; allDevices: boolean }> {
  return requestAdminAuthJson('/admin/auth/logout-all', { method: 'POST' }, options);
}

export async function requestAdminPasswordReset(
  input: { email: string; turnstileToken?: string | undefined },
  options?: AdminAuthRequestOptions,
): Promise<{ message: string }> {
  return requestAdminAuthJson(
    '/admin/auth/forgot-password',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

export async function confirmAdminPasswordReset(
  input: { token: string; password: string; confirmPassword: string },
  options?: AdminAuthRequestOptions,
): Promise<{ reset: boolean; message: string }> {
  return requestAdminAuthJson(
    '/admin/auth/reset-password',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

export async function fetchCurrentAdmin(
  options?: AdminAuthRequestOptions,
): Promise<AdminSessionUser | null> {
  try {
    const res = await requestAdminAuthJson<{ admin: AdminSessionUser }>(
      '/admin/auth/me',
      { method: 'GET' },
      options,
    );
    return res.admin;
  } catch (err) {
    if (err instanceof AdminAuthApiError && err.statusCode === 401) {
      try {
        await refreshAdminSession(options);
        const retried = await requestAdminAuthJson<{ admin: AdminSessionUser }>(
          '/admin/auth/me',
          { method: 'GET' },
          options,
        );
        return retried.admin;
      } catch {
        return null;
      }
    }
    return null;
  }
}
