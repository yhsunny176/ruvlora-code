import { Module, Global } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { RolesGuard } from './roles.guard';
import { AuthSecurityService } from './auth-security.service';
import { AuthMailerService } from './auth-mailer.service';

@Global()
@Module({
  providers: [AuthService, AuthGuard, RolesGuard, AuthSecurityService, AuthMailerService],
  exports: [AuthService, AuthGuard, RolesGuard, AuthSecurityService, AuthMailerService],
})
export class AuthModule {}
