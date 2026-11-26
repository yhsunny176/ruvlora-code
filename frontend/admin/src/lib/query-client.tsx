'use client';

import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { resolveAdminApiBaseUrl } from './env';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string | undefined;
  public readonly details: unknown;
  public retriedAfterRefresh = false;

  constructor(
    status: number,
    message: string,
    options?: {
      code?: string | undefined;
      details?: unknown;
      retriedAfterRefresh?: boolean | undefined;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code;
    this.details = options?.details;
    this.retriedAfterRefresh = options?.retriedAfterRefresh ?? false;
  }
}

export type TokenGetter = () => Promise<string | null> | string | null;
export type TokenRefreshHandler = () => Promise<string | null>;
export type AuthFailureHandler = (nextPath?: string) => void;

export interface AdminAuthAdapter {
  getAccessToken?: TokenGetter;
  refreshAccessToken: TokenRefreshHandler;
  onAuthFailure?: AuthFailureHandler;
}

const defaultRedirectOnAuthFailure: AuthFailureHandler = (nextPath) => {
  if (typeof window === 'undefined') {
    return;
  }
  const currentPath = nextPath ?? `${window.location.pathname}${window.location.search}`;
  const target =
    currentPath && currentPath !== '/login'
      ? `/login?next=${encodeURIComponent(currentPath)}`
      : '/login';
  window.location.assign(target);
};

let activeAuthAdapter: AdminAuthAdapter = {
  getAccessToken: () => null,
  refreshAccessToken: async () => null,
  onAuthFailure: defaultRedirectOnAuthFailure,
};

let inflightRefreshPromise: Promise<string | null> | null = null;

/**
 * Registers the active auth adapter (wired to Supabase session refresh in Task 4.1c).
 */
export function configureAdminAuthAdapter(adapter: Partial<AdminAuthAdapter>): void {
  activeAuthAdapter = {
    ...activeAuthAdapter,
    ...adapter,
  };
}

/**
 * Deduplicates concurrent silent token refresh attempts so parallel 401s
 * only trigger a single refresh request.
 */
export async function refreshSessionTokenOnce(
  refreshFn: TokenRefreshHandler = activeAuthAdapter.refreshAccessToken,
): Promise<string | null> {
  if (!inflightRefreshPromise) {
    inflightRefreshPromise = Promise.resolve()
      .then(() => refreshFn())
      .catch(() => null)
      .finally(() => {
        inflightRefreshPromise = null;
      });
  }
  return inflightRefreshPromise;
}

export interface ApiFetchOptions extends RequestInit {
  baseUrl?: string;
  authAdapter?: Partial<AdminAuthAdapter>;
  fetchImpl?: typeof fetch;
}

/**
 * Admin API fetch wrapper with automatic silent token refresh on 401 (single retry).
 * If the silent refresh fails or the retried request still returns 401, calls `onAuthFailure`.
 */
export async function adminApiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const {
    baseUrl,
    authAdapter,
    fetchImpl = fetch,
    headers: initialHeaders,
    ...requestInit
  } = options;

  const adapter: AdminAuthAdapter = {
    ...activeAuthAdapter,
    ...authAdapter,
  };

  let url: string;
  if (path.startsWith('http')) {
    url = path;
  } else {
    const resolvedBaseUrl = baseUrl ?? resolveAdminApiBaseUrl();
    if (!resolvedBaseUrl) {
      throw new ApiError(503, 'Backend API URL is not configured for this environment.', {
        code: 'API_NOT_CONFIGURED',
      });
    }
    url = `${resolvedBaseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
  }

  const executeRequest = async (token: string | null): Promise<Response> => {
    const headers = new Headers(initialHeaders);
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (requestInit.body && typeof requestInit.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    return fetchImpl(url, {
      ...requestInit,
      headers,
      credentials: requestInit.credentials ?? 'include',
    });
  };

  const initialToken = adapter.getAccessToken ? await adapter.getAccessToken() : null;
  let response = await executeRequest(initialToken);
  let retriedAfterRefresh = false;

  if (response.status === 401) {
    const refreshedToken = await refreshSessionTokenOnce(adapter.refreshAccessToken);

    if (!refreshedToken) {
      adapter.onAuthFailure?.();
      throw new ApiError(401, 'Session expired. Please sign in again.', {
        code: 'AUTH_REFRESH_FAILED',
        retriedAfterRefresh: true,
      });
    }

    retriedAfterRefresh = true;
    response = await executeRequest(refreshedToken);

    if (response.status === 401) {
      adapter.onAuthFailure?.();
      throw new ApiError(401, 'Session expired after token refresh.', {
        code: 'UNAUTHORIZED_AFTER_REFRESH',
        retriedAfterRefresh: true,
      });
    }
  }

  if (!response.ok) {
    let payload: unknown = null;
    let message = `Request failed with status ${response.status}`;
    try {
      payload = await response.json();
      if (
        payload &&
        typeof payload === 'object' &&
        'message' in payload &&
        typeof (payload as { message: unknown }).message === 'string'
      ) {
        message = (payload as { message: string }).message;
      }
    } catch {
      // Non-JSON error body
    }
    throw new ApiError(response.status, message, {
      details: payload,
      retriedAfterRefresh,
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export interface CreateAdminQueryClientOptions {
  authAdapter?: Partial<AdminAuthAdapter>;
}

/**
 * Creates a TanStack QueryClient configured for Ruvlora Admin:
 * - If a custom queryFn throws an un-retried 401 ApiError, performs one silent refresh
 *   and allows a single retry (`failureCount < 1`).
 * - Never retries 403, 404, 409, or 422 responses.
 */
export function createAdminQueryClient(options: CreateAdminQueryClientOptions = {}): QueryClient {
  const adapter: AdminAuthAdapter = {
    ...activeAuthAdapter,
    ...options.authAdapter,
  };

  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError) {
            if (error.status === 401) {
              if (error.retriedAfterRefresh || failureCount >= 1) {
                return false;
              }
              return true;
            }
            if ([403, 404, 409, 422].includes(error.status)) {
              return false;
            }
          }
          return failureCount < 1;
        },
        retryDelay: (attemptIndex, error) => {
          if (error instanceof ApiError && error.status === 401 && !error.retriedAfterRefresh) {
            error.retriedAfterRefresh = true;
            void refreshSessionTokenOnce(adapter.refreshAccessToken).then((refreshed) => {
              if (!refreshed) {
                adapter.onAuthFailure?.();
              }
            });
            return 50;
          }
          return Math.min(1000 * 2 ** attemptIndex, 4000);
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') {
    return createAdminQueryClient();
  }
  if (!browserQueryClient) {
    browserQueryClient = createAdminQueryClient();
  }
  return browserQueryClient;
}

export function AdminQueryProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const queryClient = getQueryClient();
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
