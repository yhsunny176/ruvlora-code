import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Tracking key for one order: an HMAC of its order number, so a guest can follow their order
 * without an account and nobody can guess another order's key. Stateless, no DB column needed.
 */
function sign(orderNumber: string): string | null {
  const secret = process.env.AUTH_JWT_SECRET;
  if (!secret) return null;
  return createHmac('sha256', secret).update(`order-track:v1:${orderNumber}`).digest('base64url');
}

export function orderTrackingToken(orderNumber: string): string | null {
  return sign(orderNumber);
}

export function isValidOrderTrackingToken(orderNumber: string, token: string): boolean {
  const expected = sign(orderNumber);
  if (!expected || token.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
}
