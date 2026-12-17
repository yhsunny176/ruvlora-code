import { timingSafeEqual } from 'node:crypto';
import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';
import { clientIp } from '../../common/client-ip';

/** Sent by the storefront's server-side fetches; never by a browser. */
export const INTERNAL_KEY_HEADER = 'x-internal-key';

/**
 * Web SSR calls all come from one container IP, so they would share one 100/min bucket and
 * start failing with 429 under load. They carry `INTERNAL_API_KEY` instead and skip the limit.
 */
export function isTrustedInternalCall(
  header: unknown,
  secret: string | undefined = process.env['INTERNAL_API_KEY'],
): boolean {
  if (!secret || secret.length < 32 || typeof header !== 'string') return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

@Injectable()
export class ThrottlerBehindProxyGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    return clientIp(req as unknown as FastifyRequest);
  }

  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    return isTrustedInternalCall(request.headers[INTERNAL_KEY_HEADER]);
  }
}
