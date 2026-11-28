import { NextResponse, type NextRequest } from 'next/server';
import { sanitizeRedirectPath } from '@ruvlora/shared';

const NOINDEX_AUTH_PREFIXES = [
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/account',
  '/profile',
];

export interface StorefrontProxyEnvOptions {
  apiUrlConfigured?: boolean | undefined;
  nodeEnv?: string | undefined;
}

function isNoindexAuthPath(pathname: string): boolean {
  return NOINDEX_AUTH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function hasValidStorefrontSessionCookie(request: NextRequest, nodeEnv: string): boolean {
  const hostAt = request.cookies.get('__Host-ruvlora_web_at')?.value;
  const hostRt = request.cookies.get('__Host-ruvlora_web_rt')?.value;
  if (hostAt || hostRt) {
    return true;
  }

  if (nodeEnv === 'production') {
    return false;
  }

  const devAt = request.cookies.get('ruvlora_web_at')?.value;
  const devRt = request.cookies.get('ruvlora_web_rt')?.value;
  return Boolean(devAt || devRt);
}

function withAuthSecurityHeaders(response: NextResponse, pathname: string): NextResponse {
  if (isNoindexAuthPath(pathname)) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
  return response;
}

export function evaluateStorefrontProxy(
  request: NextRequest,
  options?: StorefrontProxyEnvOptions,
): NextResponse {
  const { pathname, search } = request.nextUrl;
  const apiUrlConfigured =
    options?.apiUrlConfigured ??
    Boolean(process.env.NEXT_PUBLIC_API_URL?.trim() || process.env.API_PROXY_TARGET?.trim());
  const nodeEnv = options?.nodeEnv ?? (process.env.NODE_ENV || 'development');

  // Always sanitize ?next= on /login and /register to prevent open-redirect phishing
  if (pathname === '/login' || pathname === '/register') {
    const rawNext = request.nextUrl.searchParams.get('next');
    if (rawNext !== null) {
      const safeNext = sanitizeRedirectPath(rawNext, '/');
      if (safeNext !== rawNext) {
        const cleanUrl = request.nextUrl.clone();
        cleanUrl.searchParams.set('next', safeNext);
        return withAuthSecurityHeaders(NextResponse.redirect(cleanUrl, 307), pathname);
      }
    }
  }

  const isProtectedAccountRoute =
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/profile' ||
    pathname.startsWith('/profile/');
  if (isProtectedAccountRoute && apiUrlConfigured) {
    if (!hasValidStorefrontSessionCookie(request, nodeEnv)) {
      const targetPath = sanitizeRedirectPath(`${pathname}${search}`, '/profile');
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = '';
      loginUrl.searchParams.set('next', targetPath);
      return withAuthSecurityHeaders(NextResponse.redirect(loginUrl, 307), pathname);
    }
  }

  return withAuthSecurityHeaders(NextResponse.next(), pathname);
}

export function proxy(request: NextRequest): NextResponse {
  return evaluateStorefrontProxy(request);
}

export default proxy;

export const config = {
  matcher: [
    '/account',
    '/account/:path*',
    '/profile',
    '/profile/:path*',
    '/login',
    '/register',
    '/verify-email',
    '/forgot-password',
    '/reset-password',
  ],
};
