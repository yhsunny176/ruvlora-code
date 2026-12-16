import {
  CustomerAddressSchema,
  CustomerOrderDetailSchema,
  CustomerOrderSummarySchema,
  WishlistResponseSchema,
  type CustomerAddress,
  type CustomerAddressInput,
  type CustomerOrderDetail,
  type CustomerOrderSummary,
} from '@ruvlora/shared';
export interface CustomerSessionUser {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: 'customer';
  emailVerified: boolean;
  phoneVerified: boolean;
}

export interface AuthRequestOptions {
  baseUrl?: string | undefined;
  signal?: AbortSignal | undefined;
}

export interface ApiFieldIssue {
  field: string;
  message: string;
  code?: string | undefined;
}

export class AuthApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly retryAfterSeconds?: number | undefined;
  readonly errors?: ApiFieldIssue[] | undefined;

  constructor(params: {
    statusCode: number;
    code?: string | undefined;
    message: string;
    retryAfterSeconds?: number | undefined;
    errors?: ApiFieldIssue[] | undefined;
  }) {
    super(params.message);
    this.name = 'AuthApiError';
    this.statusCode = params.statusCode;
    this.code = params.code ?? `HTTP_${params.statusCode}`;
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.errors = params.errors;
  }
}

export function isAuthApiConfigured(explicitBaseUrl?: string): boolean {
  const candidate =
    explicitBaseUrl !== undefined ? explicitBaseUrl : process.env.NEXT_PUBLIC_API_URL || '';
  return candidate.trim().length > 0;
}

/**
 * Resolves an Auth API endpoint URL.
 * When running in the browser and `NEXT_PUBLIC_API_URL` is configured without an explicit override,
 * routes through the same-origin `/api/v1` Next.js rewrite proxy so `__Host-` `SameSite=Lax`
 * HttpOnly cookies work as first-party cookies on `*.vercel.app` and custom domains alike.
 */
export function resolveAuthApiUrl(path: string, explicitBaseUrl?: string): string {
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

async function requestAuthJson<T>(
  path: string,
  init: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  },
  options?: AuthRequestOptions,
): Promise<T> {
  const url = resolveAuthApiUrl(path, options?.baseUrl);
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
    throw new AuthApiError({
      statusCode: response.status,
      code: typeof payload['code'] === 'string' ? payload['code'] : undefined,
      message:
        typeof payload['message'] === 'string'
          ? payload['message']
          : 'Unable to complete authentication request.',
      retryAfterSeconds:
        typeof payload['retryAfterSeconds'] === 'number' ? payload['retryAfterSeconds'] : undefined,
      errors: Array.isArray(payload['errors']) ? (payload['errors'] as ApiFieldIssue[]) : undefined,
    });
  }

  return payload as T;
}

export async function registerCustomer(
  input: {
    fullName: string;
    email: string;
    phone?: string | undefined;
    password: string;
    confirmPassword: string;
    acceptTerms: true;
    turnstileToken?: string | undefined;
  },
  options?: AuthRequestOptions,
): Promise<{ message: string; requiresEmailVerification: boolean }> {
  return requestAuthJson(
    '/auth/register',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

export async function verifyCustomerEmail(
  token: string,
  options?: AuthRequestOptions,
): Promise<{ verified: boolean; message: string }> {
  return requestAuthJson(
    '/auth/verify-email',
    {
      method: 'POST',
      body: { token },
    },
    options,
  );
}

export async function resendCustomerVerification(
  input: { email: string; turnstileToken?: string | undefined },
  options?: AuthRequestOptions,
): Promise<{ message: string }> {
  return requestAuthJson(
    '/auth/resend-verification',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

export async function loginCustomer(
  input: {
    identifier: string;
    password: string;
    rememberMe: boolean;
    turnstileToken?: string | undefined;
  },
  options?: AuthRequestOptions,
): Promise<{ user: CustomerSessionUser }> {
  return requestAuthJson(
    '/auth/login',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

export async function refreshCustomerSession(
  options?: AuthRequestOptions,
): Promise<{ authenticated: boolean }> {
  return requestAuthJson('/auth/refresh', { method: 'POST' }, options);
}

export async function logoutCustomer(
  options?: AuthRequestOptions,
): Promise<{ loggedOut: boolean }> {
  return requestAuthJson('/auth/logout', { method: 'POST' }, options);
}

export async function logoutAllCustomerSessions(
  options?: AuthRequestOptions,
): Promise<{ loggedOut: boolean; allDevices: boolean }> {
  return requestAuthJson('/auth/logout-all', { method: 'POST' }, options);
}

export async function requestCustomerPasswordReset(
  input: { email: string; turnstileToken?: string | undefined },
  options?: AuthRequestOptions,
): Promise<{ message: string }> {
  return requestAuthJson(
    '/auth/forgot-password',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

export async function confirmCustomerPasswordReset(
  input: { token: string; password: string; confirmPassword: string },
  options?: AuthRequestOptions,
): Promise<{ reset: boolean; message: string }> {
  return requestAuthJson(
    '/auth/reset-password',
    {
      method: 'POST',
      body: input,
    },
    options,
  );
}

/**
 * Persists the signed-in customer's profile details via `PATCH /auth/profile`.
 * Send `phone: ''` to remove the saved number. Performs a single silent `/auth/refresh`
 * retry when the short-lived access cookie has expired (`401`).
 */
export async function updateCustomerProfile(
  input: { fullName: string; phone?: string | undefined },
  options?: AuthRequestOptions,
): Promise<{ user: CustomerSessionUser }> {
  const send = (): Promise<{ user: CustomerSessionUser }> =>
    requestAuthJson('/auth/profile', { method: 'PATCH', body: input }, options);

  try {
    return await send();
  } catch (err) {
    if (!(err instanceof AuthApiError) || err.statusCode !== 401) {
      throw err;
    }
    try {
      await refreshCustomerSession(options);
    } catch {
      throw err;
    }
    return send();
  }
}

/**
 * Fetches `/auth/me` with an automatic single-retry silent `/auth/refresh` on `401`.
 * Returns `null` when the visitor is not authenticated.
 */
export async function fetchCurrentCustomer(
  options?: AuthRequestOptions,
): Promise<CustomerSessionUser | null> {
  // The cookies are HttpOnly, so ask which exist: a guest then makes no 401 request at all.
  const hint = await requestAuthJson<{ access: boolean; refresh: boolean }>(
    '/auth/session',
    { method: 'GET' },
    options,
  ).catch(() => null);
  if (hint && !hint.access) {
    if (!hint.refresh) return null;
    try {
      await refreshCustomerSession(options);
    } catch {
      return null;
    }
  }
  try {
    const res = await requestAuthJson<{ user: CustomerSessionUser }>(
      '/auth/me',
      { method: 'GET' },
      options,
    );
    return res.user;
  } catch (err) {
    if (err instanceof AuthApiError && err.statusCode === 401) {
      try {
        await refreshCustomerSession(options);
        const retried = await requestAuthJson<{ user: CustomerSessionUser }>(
          '/auth/me',
          { method: 'GET' },
          options,
        );
        return retried.user;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/** Runs a signed-in request, retrying once after a silent `/auth/refresh` on `401`. */
async function withSessionRetry<T>(
  send: () => Promise<T>,
  options?: AuthRequestOptions,
): Promise<T> {
  try {
    return await send();
  } catch (err) {
    if (!(err instanceof AuthApiError) || err.statusCode !== 401) {
      throw err;
    }
    try {
      await refreshCustomerSession(options);
    } catch {
      throw err;
    }
    return send();
  }
}

type SafeParser<T> = {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
};

function parseOrResponseError<T>(schema: SafeParser<T>, payload: unknown): T {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new AuthApiError({
      statusCode: 502,
      message: 'We could not read your orders right now. Please try again.',
    });
  }
  return parsed.data;
}

/** Orders placed from this account (`GET /account/orders`), newest first. */
export async function fetchMyOrders(options?: AuthRequestOptions): Promise<CustomerOrderSummary[]> {
  const payload = await withSessionRetry(
    () => requestAuthJson<unknown>('/account/orders', { method: 'GET' }, options),
    options,
  );
  const orders = (payload as { orders?: unknown } | null)?.orders;
  return parseOrResponseError(CustomerOrderSummarySchema.array(), orders);
}

export async function fetchMyOrder(
  orderNumber: string,
  options?: AuthRequestOptions,
): Promise<CustomerOrderDetail> {
  const payload = await withSessionRetry(
    () =>
      requestAuthJson<unknown>(
        `/account/orders/${encodeURIComponent(orderNumber)}`,
        { method: 'GET' },
        options,
      ),
    options,
  );
  return parseOrResponseError(CustomerOrderDetailSchema, payload);
}

/** Cancels a still-pending order; the API refuses (409) once the team has confirmed it. */
export async function cancelMyOrder(
  orderNumber: string,
  reason: string,
  options?: AuthRequestOptions,
): Promise<void> {
  const trimmed = reason.trim();
  await withSessionRetry(
    () =>
      requestAuthJson(
        `/account/orders/${encodeURIComponent(orderNumber)}/cancel`,
        { method: 'POST', body: trimmed ? { reason: trimmed } : {} },
        options,
      ),
    options,
  );
}

/** Saved delivery addresses of this account (`GET /account/addresses`), default first. */
export async function fetchMyAddresses(options?: AuthRequestOptions): Promise<CustomerAddress[]> {
  const payload = await withSessionRetry(
    () => requestAuthJson<unknown>('/account/addresses', { method: 'GET' }, options),
    options,
  );
  const addresses = (payload as { addresses?: unknown } | null)?.addresses;
  return parseOrResponseError(CustomerAddressSchema.array(), addresses);
}

/** Creates (no id) or updates (id) a saved address. 409 `ADDRESS_EXISTS` for a duplicate. */
export async function saveMyAddress(
  input: CustomerAddressInput,
  id?: string,
  options?: AuthRequestOptions,
): Promise<CustomerAddress> {
  const payload = await withSessionRetry(
    () =>
      requestAuthJson<unknown>(
        id ? `/account/addresses/${encodeURIComponent(id)}` : '/account/addresses',
        { method: id ? 'PATCH' : 'POST', body: input },
        options,
      ),
    options,
  );
  return parseOrResponseError(CustomerAddressSchema, payload);
}

export async function deleteMyAddress(id: string, options?: AuthRequestOptions): Promise<void> {
  await withSessionRetry(
    () =>
      requestAuthJson(
        `/account/addresses/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        options,
      ),
    options,
  );
}

/** Makes one address the default; returns the whole updated list. */
export async function setMyDefaultAddress(
  id: string,
  options?: AuthRequestOptions,
): Promise<CustomerAddress[]> {
  const payload = await withSessionRetry(
    () =>
      requestAuthJson<unknown>(
        `/account/addresses/${encodeURIComponent(id)}/default`,
        { method: 'POST' },
        options,
      ),
    options,
  );
  const addresses = (payload as { addresses?: unknown } | null)?.addresses;
  return parseOrResponseError(CustomerAddressSchema.array(), addresses);
}

const wishlistIds = (payload: unknown): string[] =>
  parseOrResponseError(WishlistResponseSchema, payload).productIds;

/** Saved product ids of this account, newest first. */
export async function fetchMyWishlist(options?: AuthRequestOptions): Promise<string[]> {
  return wishlistIds(
    await withSessionRetry(
      () => requestAuthJson<unknown>('/account/wishlist', { method: 'GET' }, options),
      options,
    ),
  );
}

/** Saves (`add`) or removes a product; returns the account's whole list. */
export async function setMyWishlistItem(
  productId: string,
  add: boolean,
  options?: AuthRequestOptions,
): Promise<string[]> {
  return wishlistIds(
    await withSessionRetry(
      () =>
        requestAuthJson<unknown>(
          `/account/wishlist/${encodeURIComponent(productId)}`,
          { method: add ? 'PUT' : 'DELETE' },
          options,
        ),
      options,
    ),
  );
}

/** Adds the guest list to the account on sign-in (no duplicates); returns the merged list. */
export async function mergeMyWishlist(
  productIds: readonly string[],
  options?: AuthRequestOptions,
): Promise<string[]> {
  return wishlistIds(
    await withSessionRetry(
      () =>
        requestAuthJson<unknown>(
          '/account/wishlist/merge',
          { method: 'POST', body: { productIds } },
          options,
        ),
      options,
    ),
  );
}
