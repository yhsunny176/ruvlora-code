import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000, // 1 minute
        limit: 100, // 100 requests / minute for public browse
      },
      {
        name: 'checkout',
        ttl: 900000, // 15 minutes
        limit: 3, // max 3 orders per 15 minutes per IP/phone
      },
      {
        name: 'auth',
        ttl: 900000, // 15 minutes
        limit: 5, // max 5 login / MFA attempts per 15 minutes
      },
    ]),
  ],
  exports: [ThrottlerModule],
})
export class AppThrottlerModule {}
