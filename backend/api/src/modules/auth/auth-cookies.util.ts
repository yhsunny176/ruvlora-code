import { ForbiddenException } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { isOriginAllowed } from '../../config/cors.config';
import type { AuthAppScope } from '../../database/schema';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const MFA_CHALLENGE_COOKIE_TTL_SECONDS = 10 * 60; // 10 minutes
export const WEB_SESSION_TTL_SECONDS = 24 * 60 * 60; // 24 hours (browser session server ceiling)
export const WEB_REMEMBER_ME_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours (browser session server ceiling)
export const ADMIN_REMEMBER_ME_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days hard ceiling
export const ADMIN_TRUSTED_DEVICE_TTL_SECONDS = 30 * 24 * 60 * 60; // "Remember this device": 30 days

export interface AuthCookieNames {
  access: string;
  refresh: string;
}

export interface BuildAuthCookiePairOptions {
  scope: AuthAppScope;
  accessToken: string;
  refreshToken: string;
  rememberMe: boolean;
  isSecure?: boolean | undefined;
}

export interface VerifyCsrfOriginOptions {
  origin?: string | undefined;
  referer?: string | undefined;
  secFetchSite?: string | undefined;
  allowedOrigins: string[];
}

export function isSecureCookieEnv(
  nodeEnv: string = process.env.NODE_ENV || 'development',
): boolean {
  return nodeEnv === 'production';
}

/**
 * Returns isolated Storefront (`web`) and Admin (`admin`) cookie names.
 * Uses the RFC 6265bis `__Host-` prefix when `isSecure` is true (requires `Secure`, `Path=/`, and no `Domain`).
 */
export function getAuthCookieNames(scope: AuthAppScope, isSecure = true): AuthCookieNames {
  const prefix = isSecure ? '__Host-' : '';
  return {
    access: `${prefix}ruvlora_${scope}_at`,
    refresh: `${prefix}ruvlora_${scope}_rt`,
  };
}

export function getSessionTtlSeconds(scope: AuthAppScope, rememberMe: boolean): number {
  if (scope === 'admin') {
    return rememberMe ? ADMIN_REMEMBER_ME_TTL_SECONDS : ADMIN_SESSION_TTL_SECONDS;
  }
  return rememberMe ? WEB_REMEMBER_ME_TTL_SECONDS : WEB_SESSION_TTL_SECONDS;
}

export function computeSessionExpiresAt(
  scope: AuthAppScope,
  rememberMe: boolean,
  now: Date = new Date(),
): Date {
  const ttlSeconds = getSessionTtlSeconds(scope, rememberMe);
  return new Date(now.getTime() + ttlSeconds * 1000);
}

function serializeCookie(
  name: string,
  value: string,
  options: {
    isSecure: boolean;
    maxAgeSeconds?: number | undefined;
    expires?: Date | undefined;
  },
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly'];
  if (options.isSecure) {
    parts.push('Secure');
  }
  parts.push('SameSite=Lax');

  if (options.maxAgeSeconds !== undefined) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`);
  }
  if (options.expires !== undefined) {
    parts.push(`Expires=${options.expires.toUTCString()}`);
  }

  return parts.join('; ');
}

/**
 * Builds the `[accessCookie, refreshCookie]` `Set-Cookie` header pair.
 * When `rememberMe` is false, `Max-Age` and `Expires` are omitted so the browser clears them on close.
 */
export function buildAuthCookiePair(options: BuildAuthCookiePairOptions): [string, string] {
  const isSecure = options.isSecure ?? isSecureCookieEnv();
  const names = getAuthCookieNames(options.scope, isSecure);

  const accessMaxAge = options.rememberMe ? ACCESS_TOKEN_TTL_SECONDS : undefined;
  const refreshMaxAge = options.rememberMe ? getSessionTtlSeconds(options.scope, true) : undefined;

  return [
    serializeCookie(names.access, options.accessToken, {
      isSecure,
      maxAgeSeconds: accessMaxAge,
    }),
    serializeCookie(names.refresh, options.refreshToken, {
      isSecure,
      maxAgeSeconds: refreshMaxAge,
    }),
  ];
}

export function buildClearAuthCookies(
  scope: AuthAppScope,
  isSecure: boolean = isSecureCookieEnv(),
): [string, string] {
  const names = getAuthCookieNames(scope, isSecure);
  const epoch = new Date(0);

  return [
    serializeCookie(names.access, '', { isSecure, maxAgeSeconds: 0, expires: epoch }),
    serializeCookie(names.refresh, '', { isSecure, maxAgeSeconds: 0, expires: epoch }),
  ];
}

export function getAdminMfaCookieName(isSecure = true): string {
  return `${isSecure ? '__Host-' : ''}ruvlora_admin_mfa`;
}

export function buildAdminMfaChallengeCookie(
  rawChallengeToken: string,
  isSecure: boolean = isSecureCookieEnv(),
): string {
  return serializeCookie(getAdminMfaCookieName(isSecure), rawChallengeToken, {
    isSecure,
    maxAgeSeconds: MFA_CHALLENGE_COOKIE_TTL_SECONDS,
  });
}

export function buildClearAdminMfaChallengeCookie(isSecure: boolean = isSecureCookieEnv()): string {
  return serializeCookie(getAdminMfaCookieName(isSecure), '', {
    isSecure,
    maxAgeSeconds: 0,
    expires: new Date(0),
  });
}

export function readAdminMfaChallengeCookie(
  cookieHeader: string | undefined,
  nodeEnv: string = process.env.NODE_ENV || 'development',
): string | null {
  const cookies = parseCookieHeader(cookieHeader);
  const hostValue = cookies[getAdminMfaCookieName(true)];
  if (hostValue) {
    return hostValue;
  }
  if (nodeEnv === 'production') {
    return null;
  }
  return cookies[getAdminMfaCookieName(false)] || null;
}

/** Only the access cookie, for re-signing the current session (e.g. after turning two-factor on). */
export function buildAccessCookie(options: {
  scope: AuthAppScope;
  accessToken: string;
  rememberMe: boolean;
  isSecure?: boolean | undefined;
}): string {
  const isSecure = options.isSecure ?? isSecureCookieEnv();
  return serializeCookie(getAuthCookieNames(options.scope, isSecure).access, options.accessToken, {
    isSecure,
    maxAgeSeconds: options.rememberMe ? ACCESS_TOKEN_TTL_SECONDS : undefined,
  });
}

export function getAdminTrustedDeviceCookieName(isSecure = true): string {
  return `${isSecure ? '__Host-' : ''}ruvlora_admin_td`;
}

export function buildAdminTrustedDeviceCookie(
  rawToken: string,
  isSecure: boolean = isSecureCookieEnv(),
): string {
  return serializeCookie(getAdminTrustedDeviceCookieName(isSecure), rawToken, {
    isSecure,
    maxAgeSeconds: ADMIN_TRUSTED_DEVICE_TTL_SECONDS,
  });
}

export function buildClearAdminTrustedDeviceCookie(
  isSecure: boolean = isSecureCookieEnv(),
): string {
  return serializeCookie(getAdminTrustedDeviceCookieName(isSecure), '', {
    isSecure,
    maxAgeSeconds: 0,
    expires: new Date(0),
  });
}

export function readAdminTrustedDeviceCookie(
  cookieHeader: string | undefined,
  nodeEnv: string = process.env.NODE_ENV || 'development',
): string | null {
  const cookies = parseCookieHeader(cookieHeader);
  const hostValue = cookies[getAdminTrustedDeviceCookieName(true)];
  if (hostValue) {
    return hostValue;
  }
  if (nodeEnv === 'production') {
    return null;
  }
  return cookies[getAdminTrustedDeviceCookieName(false)] || null;
}

export function applySetCookies(reply: FastifyReply, cookies: string[]): void {
  reply.header('Cache-Control', 'no-store');
  reply.header('Set-Cookie', cookies);
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const parsed: Record<string, string> = {};
  if (!cookieHeader) {
    return parsed;
  }

  for (const segment of cookieHeader.split(';')) {
    const trimmed = segment.trim();
    if (!trimmed) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;

    const rawName = trimmed.slice(0, eqIndex).trim();
    const rawValue = trimmed.slice(eqIndex + 1).trim();
    if (!rawName || Object.prototype.hasOwnProperty.call(parsed, rawName)) {
      continue;
    }

    try {
      parsed[rawName] = decodeURIComponent(rawValue);
    } catch {
      parsed[rawName] = rawValue;
    }
  }

  return parsed;
}

/**
 * Reads a scoped (`web` or `admin`) auth cookie.
 * In `production`, strictly accepts only `__Host-` cookies to block subdomain cookie-tossing attacks.
 */
export function readScopedAuthCookie(
  cookieHeader: string | undefined,
  scope: AuthAppScope,
  kind: 'access' | 'refresh',
  nodeEnv: string = process.env.NODE_ENV || 'development',
): string | null {
  const cookies = parseCookieHeader(cookieHeader);
  const hostNames = getAuthCookieNames(scope, true);
  const hostTarget = kind === 'access' ? hostNames.access : hostNames.refresh;
  const hostValue = cookies[hostTarget];
  if (hostValue) {
    return hostValue;
  }

  if (nodeEnv === 'production') {
    return null;
  }

  const devNames = getAuthCookieNames(scope, false);
  const devTarget = kind === 'access' ? devNames.access : devNames.refresh;
  return cookies[devTarget] || null;
}

function extractOriginFromReferer(referer: string | undefined): string | null {
  if (!referer) {
    return null;
  }
  try {
    const url = new URL(referer);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Validates `Origin` (or `Referer` fallback) against the explicit `allowedOrigins` list
 * for mutating cookie-authenticated endpoints (`/auth/refresh`, `/auth/logout`, `/auth/logout-all`).
 */
export function verifyCsrfOrigin(options: VerifyCsrfOriginOptions): boolean {
  const candidateOrigin = options.origin?.trim() || extractOriginFromReferer(options.referer);
  if (!candidateOrigin) {
    return false;
  }

  if (options.secFetchSite === 'cross-site' && !options.origin) {
    return false;
  }

  // Always pass 'production' to enforce strict allowlist evaluation even in dev/test
  return isOriginAllowed(candidateOrigin, options.allowedOrigins, 'production');
}

export function assertCsrfOrigin(options: VerifyCsrfOriginOptions): void {
  if (!verifyCsrfOrigin(options)) {
    throw new ForbiddenException('Cross-origin cookie request blocked by CSRF protection');
  }
}
