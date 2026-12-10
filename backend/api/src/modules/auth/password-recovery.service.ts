import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AdminResetPasswordSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
} from '@ruvlora/shared';
import type { z } from 'zod';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../../database';
import {
  adminUsers,
  authSessions,
  customerProfiles,
  type AdminUser,
  type AuthAppScope,
  type CustomerProfile,
} from '../../database/schema';
import { AntiFraudService } from '../orders/anti-fraud.service';
import { buildClearAuthCookies } from './auth-cookies.util';
import { AuthMailerService } from './auth-mailer.service';
import { AuthSecurityService, PASSWORD_RESET_TTL_MS } from './auth-security.service';
import type { RequestMetadata } from './customer-auth.service';

export const PASSWORD_RECOVERY_REPO_PORT = Symbol('PASSWORD_RECOVERY_REPO_PORT');

export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
export type CustomerResetPasswordInput = z.infer<typeof ResetPasswordSchema>;
export type AdminResetPasswordInput = z.infer<typeof AdminResetPasswordSchema>;

export const UNIFORM_FORGOT_PASSWORD_MESSAGE =
  'If an account exists for that email address, password reset instructions have been sent.';

export interface PasswordRecoveryRepositoryPort {
  findCustomerByEmail(email: string): Promise<CustomerProfile | null>;
  findAdminByEmail(email: string): Promise<AdminUser | null>;
  updateCustomerPasswordAndRevokeSessions(params: {
    userId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }>;
  updateAdminPasswordAndRevokeSessions(params: {
    adminId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }>;
}

class DrizzlePasswordRecoveryRepository implements PasswordRecoveryRepositoryPort {
  async findCustomerByEmail(email: string): Promise<CustomerProfile | null> {
    const rows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.email, email))
      .limit(1);
    return rows[0] ?? null;
  }

  async findAdminByEmail(email: string): Promise<AdminUser | null> {
    const rows = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
    return rows[0] ?? null;
  }

  async updateCustomerPasswordAndRevokeSessions(params: {
    userId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }> {
    return db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(customerProfiles)
        .where(eq(customerProfiles.id, params.userId))
        .limit(1);

      if (!existing[0]) {
        return { updated: false, revokedSessionsCount: 0 };
      }

      await tx
        .update(customerProfiles)
        .set({
          passwordHash: params.passwordHash,
          emailVerifiedAt: existing[0].emailVerifiedAt ?? params.now,
          updatedAt: params.now,
        })
        .where(eq(customerProfiles.id, params.userId));

      const revoked = await tx
        .update(authSessions)
        .set({ revokedAt: params.now })
        .where(
          and(
            eq(authSessions.userId, params.userId),
            eq(authSessions.appScope, 'web'),
            isNull(authSessions.revokedAt),
          ),
        )
        .returning({ id: authSessions.id });

      return { updated: true, revokedSessionsCount: revoked.length };
    });
  }

  async updateAdminPasswordAndRevokeSessions(params: {
    adminId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }> {
    return db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(adminUsers)
        .where(and(eq(adminUsers.id, params.adminId), eq(adminUsers.isActive, true)))
        .limit(1);

      if (!existing[0]) {
        return { updated: false, revokedSessionsCount: 0 };
      }

      await tx
        .update(adminUsers)
        .set({
          passwordHash: params.passwordHash,
          updatedAt: params.now,
        })
        .where(eq(adminUsers.id, params.adminId));

      const revoked = await tx
        .update(authSessions)
        .set({ revokedAt: params.now })
        .where(
          and(
            eq(authSessions.userId, params.adminId),
            eq(authSessions.appScope, 'admin'),
            isNull(authSessions.revokedAt),
          ),
        )
        .returning({ id: authSessions.id });

      return { updated: true, revokedSessionsCount: revoked.length };
    });
  }
}

@Injectable()
export class PasswordRecoveryService {
  private readonly repo: PasswordRecoveryRepositoryPort;

  constructor(
    private readonly securityService: AuthSecurityService,
    private readonly mailerService: AuthMailerService,
    private readonly antiFraudService: AntiFraudService,
    @Optional() private readonly configService?: ConfigService,
    @Optional() @Inject(PASSWORD_RECOVERY_REPO_PORT) repo?: PasswordRecoveryRepositoryPort,
  ) {
    this.repo = repo ?? new DrizzlePasswordRecoveryRepository();
  }

  private getPortalBaseUrl(appScope: AuthAppScope): string {
    if (appScope === 'admin') {
      const url =
        this.configService?.get<string>('ADMIN_URL') ||
        process.env.ADMIN_URL ||
        'http://localhost:3001';
      return url.replace(/\/+$/, '');
    }

    const url =
      this.configService?.get<string>('STOREFRONT_URL') ||
      process.env.STOREFRONT_URL ||
      'http://localhost:3000';
    return url.replace(/\/+$/, '');
  }

  async requestPasswordReset(
    dto: ForgotPasswordInput,
    appScope: AuthAppScope,
    meta: RequestMetadata,
  ): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const compositeIdentifier = `${appScope}:${email}`;

    await this.securityService.assertNotLockedOut({
      scope: 'forgot_password',
      ipAddress: meta.ipAddress,
      identifier: compositeIdentifier,
    });

    const verifiedTurnstile = await this.antiFraudService.verifyTurnstileToken(
      dto.turnstileToken ?? '',
      meta.ipAddress,
    );
    if (!verifiedTurnstile) {
      throw new ForbiddenException({
        code: 'TURNSTILE_FAILED',
        message: 'Security challenge verification failed. Please try again.',
      });
    }

    await this.securityService.recordFailedAttempt({
      scope: 'forgot_password',
      appScope,
      ipAddress: meta.ipAddress,
      identifier: compositeIdentifier,
      userAgent: meta.userAgent,
    });

    const now = new Date();
    let targetUser: { id: string; email: string; fullName: string } | null = null;

    if (appScope === 'web') {
      // Owner decision 2026-12-10: storefront says plainly why no email is coming (admin stays uniform)
      const customer = await this.repo.findCustomerByEmail(email);
      if (!customer) {
        throw new NotFoundException({
          code: 'ACCOUNT_NOT_FOUND',
          message: 'No account uses this email. Check the spelling or create an account.',
        });
      }
      if (
        customer.isLocked ||
        (customer.lockedUntil && customer.lockedUntil.getTime() > now.getTime())
      ) {
        throw new ForbiddenException({
          code: 'ACCOUNT_LOCKED',
          message: 'This account is locked right now. Please try again later or contact us.',
        });
      }
      targetUser = { id: customer.id, email: customer.email, fullName: customer.fullName };
    } else {
      const admin = await this.repo.findAdminByEmail(email);
      if (
        admin &&
        admin.isActive &&
        !admin.isLocked &&
        (!admin.lockedUntil || admin.lockedUntil.getTime() <= now.getTime())
      ) {
        targetUser = {
          id: admin.id,
          email: admin.email,
          fullName: admin.fullName,
        };
      }
    }

    if (!targetUser) {
      await this.securityService.equalizeDummyPasswordVerify('RuvloraRecoveryTimingEqualizer#2026');
      return { message: UNIFORM_FORGOT_PASSWORD_MESSAGE };
    }

    const token = await this.securityService.issueToken({
      userId: targetUser.id,
      appScope,
      purpose: 'password_reset',
      ttlMs: PASSWORD_RESET_TTL_MS,
      now,
    });

    const resetUrl = `${this.getPortalBaseUrl(appScope)}/reset-password?token=${encodeURIComponent(token.rawToken)}`;
    await this.mailerService.sendPasswordReset({
      to: targetUser.email,
      fullName: targetUser.fullName,
      resetUrl,
      appScope,
      expiresInMinutes: 30,
    });

    await this.securityService.recordAuditEvent({
      userId: targetUser.id,
      appScope,
      eventType: 'password_reset_requested',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: UNIFORM_FORGOT_PASSWORD_MESSAGE };
  }

  async resetPassword(
    dto: CustomerResetPasswordInput | AdminResetPasswordInput,
    appScope: AuthAppScope,
    meta: RequestMetadata,
  ): Promise<{ reset: true; message: string; cookies: [string, string] }> {
    const now = new Date();
    const consumed = await this.securityService.consumeSingleUseToken({
      rawToken: dto.token,
      appScope,
      purpose: 'password_reset',
      now,
    });

    if (!consumed) {
      throw new BadRequestException({
        code: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'This password reset link is invalid or has already expired.',
      });
    }

    const passwordHash = await this.securityService.hashPassword(dto.password);

    const mutation =
      appScope === 'web'
        ? await this.repo.updateCustomerPasswordAndRevokeSessions({
            userId: consumed.userId,
            passwordHash,
            now,
          })
        : await this.repo.updateAdminPasswordAndRevokeSessions({
            adminId: consumed.userId,
            passwordHash,
            now,
          });

    if (!mutation.updated) {
      throw new BadRequestException({
        code: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'This password reset link is invalid or has already expired.',
      });
    }

    await this.securityService.recordAuditEvent({
      userId: consumed.userId,
      appScope,
      eventType: 'password_reset_completed',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { revokedSessionsCount: mutation.revokedSessionsCount },
    });

    return {
      reset: true,
      message: 'Your password has been updated. All previous sessions have been signed out.',
      cookies: buildClearAuthCookies(appScope),
    };
  }
}
