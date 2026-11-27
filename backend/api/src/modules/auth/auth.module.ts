import { Module, Global } from '@nestjs/common';
import { AntiFraudService } from '../orders/anti-fraud.service';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { RolesGuard } from './roles.guard';
import { AuthSecurityService } from './auth-security.service';
import { AuthMailerService } from './auth-mailer.service';
import { CustomerAuthService } from './customer-auth.service';
import { CustomerAuthController } from './customer-auth.controller';

@Global()
@Module({
  controllers: [CustomerAuthController],
  providers: [
    AuthService,
    AuthGuard,
    RolesGuard,
    AuthSecurityService,
    AuthMailerService,
    CustomerAuthService,
    AntiFraudService,
  ],
  exports: [
    AuthService,
    AuthGuard,
    RolesGuard,
    AuthSecurityService,
    AuthMailerService,
    CustomerAuthService,
  ],
})
export class AuthModule {}
