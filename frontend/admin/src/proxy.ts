import { NextResponse, type NextRequest } from 'next/server';
import { sanitizeRedirectPath } from '@ruvlora/shared';
import { buildAdminCsp, createNonce } from '@/lib/csp';

const PUBLIC_ADMIN_PATHS = new Set([
  '/login',
  '/login/mfa',
  '/forgot-password',
  '/reset-password',
  '/api/health',
]);

export interface AdminProxyEnvOptions {
  apiUrlConfigured?: boolean | undefined;
  nodeEnv?: string | undefined;
  /** Request headers to forward to rendering (carries the nonce CSP). */
  requestHeaders?: Headers | undefined;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = atob(padded);
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function readScopedCookie(request: NextRequest, baseName: string, nodeEnv: string): string | null {
  const hostVal = request.cookies.get(`__Host-${baseName}`)?.value;
  if (hostVal) {
    return hostVal;
  }
  if (nodeEnv === 'production') {
    return null;
  }
  return request.cookies.get(baseName)?.value ?? null;
}

function isPublicAssetOrApiProxy(pathname: string): boolean {
  return (
    PUBLIC_ADMIN_PATHS.has(pathname) ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/logo/') ||
    pathname === '/favicon.ico' ||
    pathname === '/favicon.svg' ||
    pathname === '/robots.txt'
  );
}

export function evaluateAdminProxy(
  request: NextRequest,
  options?: AdminProxyEnvOptions,
): NextResponse {
  const { pathname, search } = request.nextUrl;
  const apiUrlConfigured =
    options?.apiUrlConfigured ??
    Boolean(process.env.NEXT_PUBLIC_API_URL?.trim() || process.env.API_PROXY_TARGET?.trim());
  const nodeEnv = options?.nodeEnv ?? (process.env.NODE_ENV || 'development');
  const pass = (): NextResponse =>
    options?.requestHeaders
      ? NextResponse.next({ request: { headers: options.requestHeaders } })
      : NextResponse.next();

  // Admin never allows public registration — always redirect /register to /login
  if (pathname === '/register' || pathname.startsWith('/register/')) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    return NextResponse.redirect(loginUrl, 307);
  }

  // Sanitize ?next= query parameters on /login and /login/mfa
  if (pathname === '/login' || pathname === '/login/mfa') {
    const rawNext = request.nextUrl.searchParams.get('next');
    if (rawNext !== null) {
      const safeNext = sanitizeRedirectPath(rawNext, '/');
      if (safeNext !== rawNext) {
        const cleanUrl = request.nextUrl.clone();
        cleanUrl.searchParams.set('next', safeNext);
        return NextResponse.redirect(cleanUrl, 307);
      }
    }
  }

  if (!apiUrlConfigured || isPublicAssetOrApiProxy(pathname)) {
    return pass();
  }

  const safeTarget = sanitizeRedirectPath(`${pathname}${search}`, '/');
  const accessToken = readScopedCookie(request, 'ruvlora_admin_at', nodeEnv);
  const refreshToken = readScopedCookie(request, 'ruvlora_admin_rt', nodeEnv);
  const mfaChallenge = readScopedCookie(request, 'ruvlora_admin_mfa', nodeEnv);

  if (accessToken) {
    const claims = decodeJwtPayload(accessToken);
    const exp = typeof claims?.['exp'] === 'number' ? claims['exp'] : 0;
    const isUnexpired = exp * 1000 > Date.now();
    const isAdminScope = claims?.['app_scope'] === 'admin';
    const role = claims?.['role'];
    const isStaffRole = role === 'owner' || role === 'manager' || role === 'staff';
    // aal2 = passed two-factor; `mfa_off` = the admin turned two-factor off (password-only).
    // This only routes pages: the API verifies the signature and re-checks the admin's setting.
    const isAal2 = claims?.['aal'] === 'aal2' || claims?.['mfa_off'] === true;

    if (isAdminScope && isStaffRole && !isAal2) {
      const mfaUrl = request.nextUrl.clone();
      mfaUrl.pathname = '/login/mfa';
      mfaUrl.search = '';
      mfaUrl.searchParams.set('next', safeTarget);
      return NextResponse.redirect(mfaUrl, 307);
    }

    if (isUnexpired && isAdminScope && isStaffRole && isAal2) {
      return pass();
    }
  }

  // Allow page load when persistent/session refresh cookie exists so silent 401 refresh can rotate
  if (refreshToken) {
    return pass();
  }

  // Pending Step-1 MFA challenge routes straight to Step-2 /login/mfa
  if (mfaChallenge) {
    const mfaUrl = request.nextUrl.clone();
    mfaUrl.pathname = '/login/mfa';
    mfaUrl.search = '';
    mfaUrl.searchParams.set('next', safeTarget);
    return NextResponse.redirect(mfaUrl, 307);
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = '/login';
  loginUrl.search = '';
  loginUrl.searchParams.set('next', safeTarget);
  return NextResponse.redirect(loginUrl, 307);
}

export function proxy(request: NextRequest): NextResponse {
  // Next reads the nonce from the request CSP header and stamps it on its scripts.
  const csp = buildAdminCsp(createNonce());
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = evaluateAdminProxy(request, { requestHeaders });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export default proxy;

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
