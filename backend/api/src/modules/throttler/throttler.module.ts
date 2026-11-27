import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

/**
 * Global DoS rate limiter.
 * Only the `default` throttler is registered globally because @nestjs/throttler applies every
 * throttler in `forRoot([...])` to ALL routes unless explicitly skipped. Route-specific limits
 * (e.g., `POST /checkout/cod`) override `default` via `@Throttle({ default: ... })`, while auth
 * endpoints enforce database-backed progressive lockouts via `AuthSecurityService`.
 */
export const GLOBAL_THROTTLERS = [
  {
    name: 'default',
    ttl: 60_000, // 1 minute
    limit: 100, // 100 requests / minute for public browse
  },
] as const;

@Module({
  imports: [ThrottlerModule.forRoot([...GLOBAL_THROTTLERS])],
  exports: [ThrottlerModule],
})
export class AppThrottlerModule {}
