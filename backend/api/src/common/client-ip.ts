import type { FastifyRequest } from 'fastify';
import type { RequestMetadata } from '../modules/auth/customer-auth.service';

/**
 * The shopper's IP for blocklists, rate limits and lockouts. `cf-connecting-ip` is ignored on
 * purpose: no Cloudflare proxy sits in front of the API, so a client could set it to anything.
 * Vercel overwrites `x-forwarded-for` with the real client IP.
 */
export function clientIp(request: FastifyRequest): string {
  const xff = request.headers['x-forwarded-for'];
  const first = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
  return first || request.ip || '127.0.0.1';
}

export function requestMeta(request: FastifyRequest): RequestMetadata {
  const userAgent = request.headers['user-agent'];
  return { ipAddress: clientIp(request), userAgent };
}
