import { Module, Global } from '@nestjs/common';
import { AntiFraudService } from '../orders/anti-fraud.service';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { RolesGuard } from './roles.guard';
import { AuthSecurityService } from './auth-security.service';
import { AuthMailerService } from './auth-mailer.service';
import { CustomerAuthService } from './customer-auth.service';
import { CustomerAuthController } from './customer-auth.controller';
import { PasswordRecoveryService } from './password-recovery.service';
import {
  AdminPasswordRecoveryController,
  CustomerPasswordRecoveryController,
} from './password-recovery.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminAuthController } from './admin-auth.controller';
import { PermissionsModule } from '../permissions/permissions.module';

@Global()
@Module({
  // Re-exported so any module can use PermissionsGuard / PermissionsService.
  imports: [PermissionsModule],
  controllers: [
    CustomerAuthController,
    CustomerPasswordRecoveryController,
    AdminPasswordRecoveryController,
    AdminAuthController,
  ],
  providers: [
    AuthService,
    AuthGuard,
    RolesGuard,
    AuthSecurityService,
    AuthMailerService,
    CustomerAuthService,
    PasswordRecoveryService,
    AdminAuthService,
    AntiFraudService,
  ],
  exports: [
    AuthService,
    AuthGuard,
    RolesGuard,
    AuthSecurityService,
    AuthMailerService,
    CustomerAuthService,
    PasswordRecoveryService,
    AdminAuthService,
    PermissionsModule,
  ],
})
export class AuthModule {}
