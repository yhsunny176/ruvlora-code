import type { FastifyRequest } from 'fastify';
import type { RequestMetadata } from '../modules/auth/customer-auth.service';

/**
 * The shopper's IP for blocklists, rate limits, lockouts and Meta CAPI.
 * - VPS (`TRUST_CF_CONNECTING_IP=true`): Cloudflare always overwrites `cf-connecting-ip`, and the
 *   firewall only admits Cloudflare, so that header is the truth. X-Forwarded-For is never read:
 *   Cloudflare and Traefik append to it, so its first hop is whatever the client typed.
 *   No header means an in-network call (web SSR -> api:4000): use the socket peer.
 * - Vercel (default): the platform overwrites `x-forwarded-for` with the real client IP.
 */
export function clientIp(request: FastifyRequest): string {
  if (process.env['TRUST_CF_CONNECTING_IP'] === 'true') {
    return headerValue(request, 'cf-connecting-ip') || request.ip || '127.0.0.1';
  }
  const first = headerValue(request, 'x-forwarded-for')?.split(',')[0]?.trim();
  return first || request.ip || '127.0.0.1';
}

function headerValue(request: FastifyRequest, name: string): string | undefined {
  const value = request.headers[name];
  return (Array.isArray(value) ? value[0] : value)?.trim();
}

export function requestMeta(request: FastifyRequest): RequestMetadata {
  const userAgent = request.headers['user-agent'];
  return { ipAddress: clientIp(request), userAgent };
}
