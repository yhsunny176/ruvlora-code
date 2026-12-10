import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import {
  normalizeBdPhone,
  parseLoginIdentifier,
  type CustomerLoginSchema,
  type CustomerProfileUpdateSchema,
  type CustomerRegisterSchema,
  type ForgotPasswordSchema,
} from '@ruvlora/shared';
import type { z } from 'zod';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../../database';
import { addCustomerPhone, findCustomerIdByPhone } from '../customers/customer-contacts';
import {
  authSessions,
  customerProfiles,
  customers,
  type AuthAppScope,
  type AuthSession,
  type CustomerProfile,
} from '../../database/schema';
import { AntiFraudService } from '../orders/anti-fraud.service';
import {
  buildAuthCookiePair,
  buildClearAuthCookies,
  computeSessionExpiresAt,
} from './auth-cookies.util';
import { AuthMailerService } from './auth-mailer.service';
import { AuthSecurityService } from './auth-security.service';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from './roles.decorator';

export const CUSTOMER_AUTH_REPO_PORT = Symbol('CUSTOMER_AUTH_REPO_PORT');

export type CustomerRegisterInput = z.infer<typeof CustomerRegisterSchema>;
export type CustomerLoginInput = z.infer<typeof CustomerLoginSchema>;
export type ResendVerificationInput = z.infer<typeof ForgotPasswordSchema>;
export type CustomerProfileUpdateInput = z.infer<typeof CustomerProfileUpdateSchema>;

export interface CustomerPublicProfile {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: 'customer';
  emailVerified: boolean;
  phoneVerified: boolean;
}

export interface RequestMetadata {
  ipAddress: string;
  userAgent?: string | undefined;
}

export interface CustomerAuthRepositoryPort {
  findProfileByEmail(email: string): Promise<CustomerProfile | null>;
  findProfileByPhone(phone: string): Promise<CustomerProfile | null>;
  findProfileById(id: string): Promise<CustomerProfile | null>;
  createCustomerProfile(input: {
    email: string;
    phone: string | null;
    passwordHash: string;
    fullName: string;
  }): Promise<CustomerProfile>;
  markEmailVerified(userId: string, now: Date): Promise<CustomerProfile | null>;
  createSession(input: {
    userId: string;
    appScope: AuthAppScope;
    familyId: string;
    parentSessionId?: string | null | undefined;
    tokenHash: string;
    parentTokenHash?: string | null | undefined;
    rememberMe: boolean;
    mfaVerified: boolean;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    expiresAt: Date;
  }): Promise<AuthSession>;
  findSessionByTokenHash(tokenHash: string, appScope: AuthAppScope): Promise<AuthSession | null>;
  findSessionById(id: string, appScope: AuthAppScope): Promise<AuthSession | null>;
  rotateSessionAtomic(params: {
    currentSessionId: string;
    now: Date;
    nextSession: {
      userId: string;
      appScope: AuthAppScope;
      familyId: string;
      tokenHash: string;
      parentTokenHash: string;
      rememberMe: boolean;
      mfaVerified: boolean;
      ipAddress?: string | null | undefined;
      userAgent?: string | null | undefined;
      expiresAt: Date;
    };
  }): Promise<AuthSession | null>;
  revokeSessionByTokenHash(
    tokenHash: string,
    appScope: AuthAppScope,
    now: Date,
  ): Promise<AuthSession | null>;
  revokeSessionFamily(familyId: string, now: Date): Promise<number>;
  revokeAllUserSessions(userId: string, appScope: AuthAppScope, now: Date): Promise<number>;
  /**
   * Updates the customer's display name and (optionally) phone number, mirroring the change onto a
   * linked COD `customers` record when present. Returns `null` when the profile no longer exists.
   */
  updateProfileDetails(params: {
    userId: string;
    fullName: string;
    phone: string | null;
    phoneChanged: boolean;
    now: Date;
  }): Promise<CustomerProfile | null>;
}

class DrizzleCustomerAuthRepository implements CustomerAuthRepositoryPort {
  async findProfileByEmail(email: string): Promise<CustomerProfile | null> {
    const rows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.email, email))
      .limit(1);
    return rows[0] ?? null;
  }

  async findProfileByPhone(phone: string): Promise<CustomerProfile | null> {
    const rows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.phone, phone))
      .limit(1);
    return rows[0] ?? null;
  }

  async findProfileById(id: string): Promise<CustomerProfile | null> {
    const rows = await db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  async createCustomerProfile(input: {
    email: string;
    phone: string | null;
    passwordHash: string;
    fullName: string;
  }): Promise<CustomerProfile> {
    return db.transaction(async (tx) => {
      const authUserId = randomUUID();
      let linkedCustomerId: string | null = null;

      if (input.phone) {
        // Any of a customer's numbers links the account (01… or +880…).
        const ownerId = await findCustomerIdByPhone(tx, input.phone);
        const existingCustomer = ownerId
          ? await tx.select().from(customers).where(eq(customers.id, ownerId)).limit(1)
          : [];

        if (existingCustomer[0]) {
          linkedCustomerId = existingCustomer[0].id;
          if (!existingCustomer[0].authUserId) {
            await tx
              .update(customers)
              .set({ authUserId, email: existingCustomer[0].email ?? input.email })
              .where(eq(customers.id, existingCustomer[0].id));
          }
        }
      }

      const inserted = await tx
        .insert(customerProfiles)
        .values({
          authUserId,
          customerId: linkedCustomerId,
          email: input.email,
          phone: input.phone,
          passwordHash: input.passwordHash,
          fullName: input.fullName,
        })
        .returning();

      if (!inserted[0]) {
        throw new Error('Failed to insert customer profile');
      }
      return inserted[0];
    });
  }

  async markEmailVerified(userId: string, now: Date): Promise<CustomerProfile | null> {
    const existing = await this.findProfileById(userId);
    if (!existing) {
      return null;
    }
    if (existing.emailVerifiedAt) {
      return existing;
    }

    const updated = await db
      .update(customerProfiles)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(eq(customerProfiles.id, userId))
      .returning();

    return updated[0] ?? null;
  }

  async createSession(input: {
    userId: string;
    appScope: AuthAppScope;
    familyId: string;
    parentSessionId?: string | null | undefined;
    tokenHash: string;
    parentTokenHash?: string | null | undefined;
    rememberMe: boolean;
    mfaVerified: boolean;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    expiresAt: Date;
  }): Promise<AuthSession> {
    const rows = await db
      .insert(authSessions)
      .values({
        userId: input.userId,
        appScope: input.appScope,
        familyId: input.familyId,
        parentSessionId: input.parentSessionId ?? null,
        tokenHash: input.tokenHash,
        parentTokenHash: input.parentTokenHash ?? null,
        rememberMe: input.rememberMe,
        mfaVerified: input.mfaVerified,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        expiresAt: input.expiresAt,
      })
      .returning();

    if (!rows[0]) {
      throw new Error('Failed to create auth session');
    }
    return rows[0];
  }

  async findSessionByTokenHash(
    tokenHash: string,
    appScope: AuthAppScope,
  ): Promise<AuthSession | null> {
    const rows = await db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.tokenHash, tokenHash), eq(authSessions.appScope, appScope)))
      .limit(1);
    return rows[0] ?? null;
  }

  async findSessionById(id: string, appScope: AuthAppScope): Promise<AuthSession | null> {
    const rows = await db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.id, id), eq(authSessions.appScope, appScope)))
      .limit(1);
    return rows[0] ?? null;
  }

  async rotateSessionAtomic(params: {
    currentSessionId: string;
    now: Date;
    nextSession: {
      userId: string;
      appScope: AuthAppScope;
      familyId: string;
      tokenHash: string;
      parentTokenHash: string;
      rememberMe: boolean;
      mfaVerified: boolean;
      ipAddress?: string | null | undefined;
      userAgent?: string | null | undefined;
      expiresAt: Date;
    };
  }): Promise<AuthSession | null> {
    return db.transaction(async (tx) => {
      const marked = await tx
        .update(authSessions)
        .set({ rotatedAt: params.now })
        .where(
          and(
            eq(authSessions.id, params.currentSessionId),
            isNull(authSessions.rotatedAt),
            isNull(authSessions.revokedAt),
            gt(authSessions.expiresAt, params.now),
          ),
        )
        .returning();

      if (!marked[0]) {
        return null;
      }

      const created = await tx
        .insert(authSessions)
        .values({
          userId: params.nextSession.userId,
          appScope: params.nextSession.appScope,
          familyId: params.nextSession.familyId,
          parentSessionId: marked[0].id,
          tokenHash: params.nextSession.tokenHash,
          parentTokenHash: params.nextSession.parentTokenHash,
          rememberMe: params.nextSession.rememberMe,
          mfaVerified: params.nextSession.mfaVerified,
          ipAddress: params.nextSession.ipAddress ?? null,
          userAgent: params.nextSession.userAgent ?? null,
          expiresAt: params.nextSession.expiresAt,
        })
        .returning();

      return created[0] ?? null;
    });
  }

  async revokeSessionByTokenHash(
    tokenHash: string,
    appScope: AuthAppScope,
    now: Date,
  ): Promise<AuthSession | null> {
    const rows = await db
      .update(authSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(authSessions.tokenHash, tokenHash),
          eq(authSessions.appScope, appScope),
          isNull(authSessions.revokedAt),
        ),
      )
      .returning();

    return rows[0] ?? null;
  }

  async revokeSessionFamily(familyId: string, now: Date): Promise<number> {
    const rows = await db
      .update(authSessions)
      .set({ revokedAt: now })
      .where(and(eq(authSessions.familyId, familyId), isNull(authSessions.revokedAt)))
      .returning({ id: authSessions.id });

    return rows.length;
  }

  async revokeAllUserSessions(userId: string, appScope: AuthAppScope, now: Date): Promise<number> {
    const rows = await db
      .update(authSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(authSessions.userId, userId),
          eq(authSessions.appScope, appScope),
          isNull(authSessions.revokedAt),
        ),
      )
      .returning({ id: authSessions.id });

    return rows.length;
  }

  async updateProfileDetails(params: {
    userId: string;
    fullName: string;
    phone: string | null;
    phoneChanged: boolean;
    now: Date;
  }): Promise<CustomerProfile | null> {
    return db.transaction(async (tx) => {
      const profileChanges: Partial<typeof customerProfiles.$inferInsert> = {
        fullName: params.fullName,
        updatedAt: params.now,
      };
      if (params.phoneChanged) {
        profileChanges.phone = params.phone;
        // A new number must be re-verified once SMS OTP (Phase 6) ships
        profileChanges.phoneVerifiedAt = null;
      }

      const updated = await tx
        .update(customerProfiles)
        .set(profileChanges)
        .where(eq(customerProfiles.id, params.userId))
        .returning();

      const profile = updated[0];
      if (!profile) {
        return null;
      }

      if (profile.customerId) {
        const customerChanges: Partial<typeof customers.$inferInsert> = {
          fullName: params.fullName,
          updatedAt: params.now,
        };

        // A new account number becomes the customer's primary number, unless another customer
        // owns it (then the admin can merge them). Old numbers stay on the customer.
        if (params.phoneChanged && params.phone) {
          const ownerId = await findCustomerIdByPhone(tx, params.phone);
          if (!ownerId || ownerId === profile.customerId) {
            await addCustomerPhone(tx, profile.customerId, {
              phone: params.phone,
              isPrimary: true,
            });
          }
        }

        await tx.update(customers).set(customerChanges).where(eq(customers.id, profile.customerId));
      }

      return profile;
    });
  }
}

function isUniqueViolation(err: unknown): boolean {
  const candidates = [err, (err as { cause?: unknown } | null)?.cause];
  return candidates.some(
    (candidate) =>
      typeof candidate === 'object' &&
      candidate !== null &&
      (candidate as { code?: unknown }).code === '23505',
  );
}

function toPublicProfile(profile: CustomerProfile): CustomerPublicProfile {
  return {
    id: profile.id,
    email: profile.email,
    phone: profile.phone,
    fullName: profile.fullName,
    role: 'customer',
    emailVerified: Boolean(profile.emailVerifiedAt),
    phoneVerified: Boolean(profile.phoneVerifiedAt),
  };
}

@Injectable()
export class CustomerAuthService {
  private readonly repo: CustomerAuthRepositoryPort;

  constructor(
    private readonly authService: AuthService,
    private readonly securityService: AuthSecurityService,
    private readonly mailerService: AuthMailerService,
    private readonly antiFraudService: AntiFraudService,
    @Optional() private readonly configService?: ConfigService,
    @Optional() @Inject(CUSTOMER_AUTH_REPO_PORT) repo?: CustomerAuthRepositoryPort,
  ) {
    this.repo = repo ?? new DrizzleCustomerAuthRepository();
  }

  private getStorefrontUrl(): string {
    const configured =
      this.configService?.get<string>('STOREFRONT_URL') ||
      process.env.STOREFRONT_URL ||
      'http://localhost:3000';
    return configured.replace(/\/+$/, '');
  }

  private async verifyTurnstileOrThrow(
    token: string | undefined,
    ipAddress: string,
  ): Promise<void> {
    const verified = await this.antiFraudService.verifyTurnstileToken(token ?? '', ipAddress);
    if (!verified) {
      throw new ForbiddenException({
        code: 'TURNSTILE_FAILED',
        message: 'Security challenge verification failed. Please try again.',
      });
    }
  }

  async register(
    dto: CustomerRegisterInput,
    meta: RequestMetadata,
  ): Promise<{ message: string; requiresEmailVerification: true }> {
    const email = dto.email.trim().toLowerCase();
    const normalizedPhone = dto.phone ? normalizeBdPhone(dto.phone) : null;

    await this.securityService.assertNotLockedOut({
      scope: 'register',
      ipAddress: meta.ipAddress,
      identifier: email,
    });

    await this.verifyTurnstileOrThrow(dto.turnstileToken, meta.ipAddress);

    await this.securityService.recordFailedAttempt({
      scope: 'register',
      appScope: 'web',
      ipAddress: meta.ipAddress,
      identifier: email,
      userAgent: meta.userAgent,
    });

    const uniformResponse = {
      message: 'Please check your email inbox to verify your account before signing in.',
      requiresEmailVerification: true as const,
    };

    const existingByEmail = await this.repo.findProfileByEmail(email);
    if (existingByEmail) {
      if (!existingByEmail.emailVerifiedAt) {
        const token = await this.securityService.issueToken({
          userId: existingByEmail.id,
          appScope: 'web',
          purpose: 'email_verify',
        });
        const verifyUrl = `${this.getStorefrontUrl()}/verify-email?token=${encodeURIComponent(token.rawToken)}`;
        await this.mailerService.sendEmailVerification({
          to: existingByEmail.email,
          fullName: existingByEmail.fullName,
          verifyUrl,
        });
        return uniformResponse;
      }
      // Owner decision 2026-12-10: say so plainly (trades email-enumeration privacy for clarity; Turnstile + lockout limit probing)
      throw new ConflictException({
        code: 'EMAIL_IN_USE',
        message: 'This email already has an account. Sign in or reset your password.',
      });
    }

    if (normalizedPhone && (await this.repo.findProfileByPhone(normalizedPhone))) {
      throw new ConflictException({
        code: 'PHONE_IN_USE',
        message: 'This phone number is already linked to another Ruvlora account.',
      });
    }

    const passwordHash = await this.securityService.hashPassword(dto.password);
    const created = await this.repo.createCustomerProfile({
      email,
      phone: normalizedPhone,
      passwordHash,
      fullName: dto.fullName.trim(),
    });

    const verifyToken = await this.securityService.issueToken({
      userId: created.id,
      appScope: 'web',
      purpose: 'email_verify',
    });

    const verifyUrl = `${this.getStorefrontUrl()}/verify-email?token=${encodeURIComponent(verifyToken.rawToken)}`;
    await this.mailerService.sendEmailVerification({
      to: created.email,
      fullName: created.fullName,
      verifyUrl,
    });

    await this.securityService.recordAuditEvent({
      userId: created.id,
      appScope: 'web',
      eventType: 'register_completed',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return uniformResponse;
  }

  async verifyEmail(
    rawToken: string,
    meta: RequestMetadata,
  ): Promise<{ verified: true; message: string }> {
    const now = new Date();
    const consumed = await this.securityService.consumeSingleUseToken({
      rawToken,
      appScope: 'web',
      purpose: 'email_verify',
      now,
    });

    if (!consumed) {
      throw new BadRequestException({
        code: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'This verification link is invalid or has already expired.',
      });
    }

    const updated = await this.repo.markEmailVerified(consumed.userId, now);
    if (!updated) {
      throw new BadRequestException({
        code: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'This verification link is invalid or has already expired.',
      });
    }

    await this.securityService.recordAuditEvent({
      userId: updated.id,
      appScope: 'web',
      eventType: 'email_verified',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      verified: true,
      message: 'Your email address has been verified. You may now sign in.',
    };
  }

  async resendVerification(
    dto: ResendVerificationInput,
    meta: RequestMetadata,
  ): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();

    await this.securityService.assertNotLockedOut({
      scope: 'resend_verification',
      ipAddress: meta.ipAddress,
      identifier: email,
    });

    await this.verifyTurnstileOrThrow(dto.turnstileToken, meta.ipAddress);

    await this.securityService.recordFailedAttempt({
      scope: 'resend_verification',
      appScope: 'web',
      ipAddress: meta.ipAddress,
      identifier: email,
      userAgent: meta.userAgent,
    });

    const profile = await this.repo.findProfileByEmail(email);
    if (profile && !profile.emailVerifiedAt) {
      const token = await this.securityService.issueToken({
        userId: profile.id,
        appScope: 'web',
        purpose: 'email_verify',
      });
      const verifyUrl = `${this.getStorefrontUrl()}/verify-email?token=${encodeURIComponent(token.rawToken)}`;
      await this.mailerService.sendEmailVerification({
        to: profile.email,
        fullName: profile.fullName,
        verifyUrl,
      });

      await this.securityService.recordAuditEvent({
        userId: profile.id,
        appScope: 'web',
        eventType: 'verification_resent',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    return {
      message:
        'If an unverified account exists for that email address, a fresh verification link has been sent.',
    };
  }

  async login(
    dto: CustomerLoginInput,
    meta: RequestMetadata,
  ): Promise<{ user: CustomerPublicProfile; cookies: [string, string] }> {
    const parsedIdentifier = parseLoginIdentifier(dto.identifier);
    if (!parsedIdentifier) {
      throw new BadRequestException({
        code: 'INVALID_IDENTIFIER',
        message: 'Enter a valid email address or Bangladesh phone number.',
      });
    }

    const normalizedKey = parsedIdentifier.value;

    await this.securityService.assertNotLockedOut({
      scope: 'web_login',
      ipAddress: meta.ipAddress,
      identifier: normalizedKey,
    });

    await this.verifyTurnstileOrThrow(dto.turnstileToken, meta.ipAddress);

    const profile =
      parsedIdentifier.type === 'email'
        ? await this.repo.findProfileByEmail(parsedIdentifier.value)
        : await this.repo.findProfileByPhone(parsedIdentifier.value);

    if (!profile || !profile.passwordHash) {
      await this.securityService.equalizeDummyPasswordVerify(dto.password);
      await this.securityService.recordFailedAttempt({
        scope: 'web_login',
        appScope: 'web',
        ipAddress: meta.ipAddress,
        identifier: normalizedKey,
        userAgent: meta.userAgent,
      });
      await this.securityService.recordAuditEvent({
        appScope: 'web',
        eventType: 'login_failed',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { reason: 'unknown_identifier' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email/phone or password.',
      });
    }

    const passwordMatches = await this.securityService.verifyPassword(
      dto.password,
      profile.passwordHash,
    );

    if (!passwordMatches) {
      await this.securityService.recordFailedAttempt({
        scope: 'web_login',
        appScope: 'web',
        ipAddress: meta.ipAddress,
        identifier: normalizedKey,
        userId: profile.id,
        userAgent: meta.userAgent,
      });
      await this.securityService.recordAuditEvent({
        userId: profile.id,
        appScope: 'web',
        eventType: 'login_failed',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { reason: 'invalid_password' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email/phone or password.',
      });
    }

    const now = new Date();
    if (
      profile.isLocked ||
      (profile.lockedUntil && profile.lockedUntil.getTime() > now.getTime())
    ) {
      throw new ForbiddenException({
        code: 'ACCOUNT_LOCKED',
        message: 'This account is temporarily locked. Please contact support or try again later.',
      });
    }

    // Verified-email gate checked ONLY after password succeeds so wrong-password probes cannot enumerate accounts
    if (!profile.emailVerifiedAt) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email address before signing in.',
      });
    }

    await this.securityService.clearFailedAttempts({
      scope: 'web_login',
      ipAddress: meta.ipAddress,
      identifier: normalizedKey,
    });

    const { rawToken: rawRefreshToken, tokenHash: refreshTokenHash } =
      this.securityService.generateOpaqueToken(32);
    const expiresAt = computeSessionExpiresAt('web', dto.rememberMe, now);

    const session = await this.repo.createSession({
      userId: profile.id,
      appScope: 'web',
      familyId: randomUUID(),
      tokenHash: refreshTokenHash,
      rememberMe: dto.rememberMe,
      mfaVerified: false,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      expiresAt,
    });

    const accessToken = await this.authService.signAccessToken({
      sub: profile.id,
      appScope: 'web',
      role: 'customer',
      sessionId: session.id,
      email: profile.email,
      phone: profile.phone ?? undefined,
      aal: 'aal1',
    });

    const cookies = buildAuthCookiePair({
      scope: 'web',
      accessToken,
      refreshToken: rawRefreshToken,
      rememberMe: dto.rememberMe,
    });

    await this.securityService.recordAuditEvent({
      userId: profile.id,
      sessionId: session.id,
      appScope: 'web',
      eventType: 'login_success',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { rememberMe: dto.rememberMe },
    });

    return {
      user: toPublicProfile(profile),
      cookies,
    };
  }

  async refreshSession(
    rawRefreshToken: string | null,
    meta: RequestMetadata,
  ): Promise<{ authenticated: true; cookies: [string, string] }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Authentication session expired. Please sign in again.',
      });
    }

    const now = new Date();
    const tokenHash = this.securityService.hashSha256(rawRefreshToken);
    const session = await this.repo.findSessionByTokenHash(tokenHash, 'web');

    if (!session) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Authentication session is invalid.',
      });
    }

    // Replay / Reuse Detection: presenting an already rotated or revoked token revokes the entire family!
    if (session.rotatedAt !== null || session.revokedAt !== null) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      await this.securityService.recordAuditEvent({
        userId: session.userId,
        sessionId: session.id,
        appScope: 'web',
        eventType: 'refresh_reuse_detected',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { familyId: session.familyId },
      });
      throw new UnauthorizedException({
        code: 'SESSION_COMPROMISED',
        message: 'Session invalidated due to detected refresh token reuse.',
      });
    }

    if (session.expiresAt.getTime() <= now.getTime()) {
      await this.repo.revokeSessionByTokenHash(tokenHash, 'web', now);
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Authentication session has expired.',
      });
    }

    const profile = await this.repo.findProfileById(session.userId);
    if (
      !profile ||
      !profile.emailVerifiedAt ||
      profile.isLocked ||
      (profile.lockedUntil && profile.lockedUntil.getTime() > now.getTime())
    ) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Account session is no longer active.',
      });
    }

    const { rawToken: nextRawRefreshToken, tokenHash: nextRefreshTokenHash } =
      this.securityService.generateOpaqueToken(32);
    const nextExpiresAt = computeSessionExpiresAt('web', session.rememberMe, now);

    const rotatedChild = await this.repo.rotateSessionAtomic({
      currentSessionId: session.id,
      now,
      nextSession: {
        userId: profile.id,
        appScope: 'web',
        familyId: session.familyId,
        tokenHash: nextRefreshTokenHash,
        parentTokenHash: session.tokenHash,
        rememberMe: session.rememberMe,
        mfaVerified: false,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt: nextExpiresAt,
      },
    });

    if (!rotatedChild) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      await this.securityService.recordAuditEvent({
        userId: session.userId,
        sessionId: session.id,
        appScope: 'web',
        eventType: 'refresh_reuse_detected',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { familyId: session.familyId, reason: 'concurrent_rotation_race' },
      });
      throw new UnauthorizedException({
        code: 'SESSION_COMPROMISED',
        message: 'Session invalidated due to detected refresh token reuse.',
      });
    }

    const nextAccessToken = await this.authService.signAccessToken({
      sub: profile.id,
      appScope: 'web',
      role: 'customer',
      sessionId: rotatedChild.id,
      email: profile.email,
      phone: profile.phone ?? undefined,
      aal: 'aal1',
    });

    const cookies = buildAuthCookiePair({
      scope: 'web',
      accessToken: nextAccessToken,
      refreshToken: nextRawRefreshToken,
      rememberMe: session.rememberMe,
    });

    await this.securityService.recordAuditEvent({
      userId: profile.id,
      sessionId: rotatedChild.id,
      appScope: 'web',
      eventType: 'refresh_rotated',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { authenticated: true, cookies };
  }

  async logout(
    rawRefreshToken: string | null,
    meta: RequestMetadata,
  ): Promise<{ loggedOut: true; cookies: [string, string] }> {
    const now = new Date();
    if (rawRefreshToken) {
      const tokenHash = this.securityService.hashSha256(rawRefreshToken);
      const revoked = await this.repo.revokeSessionByTokenHash(tokenHash, 'web', now);
      if (revoked) {
        await this.securityService.recordAuditEvent({
          userId: revoked.userId,
          sessionId: revoked.id,
          appScope: 'web',
          eventType: 'logout',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
      }
    }

    return {
      loggedOut: true,
      cookies: buildClearAuthCookies('web'),
    };
  }

  async logoutAll(
    user: AuthenticatedUser,
    meta: RequestMetadata,
  ): Promise<{ loggedOut: true; allDevices: true; cookies: [string, string] }> {
    const now = new Date();
    const revokedCount = await this.repo.revokeAllUserSessions(user.id, 'web', now);

    await this.securityService.recordAuditEvent({
      userId: user.id,
      sessionId: user.sessionId ?? null,
      appScope: 'web',
      eventType: 'logout_all',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { revokedCount },
    });

    return {
      loggedOut: true,
      allDevices: true,
      cookies: buildClearAuthCookies('web'),
    };
  }

  async getCurrentCustomer(user: AuthenticatedUser): Promise<{ user: CustomerPublicProfile }> {
    const profile = await this.loadActiveCustomerProfile(user, new Date());
    return { user: toPublicProfile(profile) };
  }

  async updateProfile(
    user: AuthenticatedUser,
    dto: CustomerProfileUpdateInput,
    meta: RequestMetadata,
  ): Promise<{ user: CustomerPublicProfile }> {
    const now = new Date();
    const profile = await this.loadActiveCustomerProfile(user, now);

    const fullName = dto.fullName.trim();
    let nextPhone = profile.phone;
    if (dto.phone !== undefined) {
      const rawPhone = dto.phone.trim();
      nextPhone = rawPhone ? normalizeBdPhone(rawPhone) : null;
      if (rawPhone && !nextPhone) {
        throw new BadRequestException({
          code: 'INVALID_PHONE',
          message: 'Enter a valid Bangladesh mobile number (e.g. 01712345678).',
        });
      }
    }

    const fullNameChanged = fullName !== profile.fullName;
    const phoneChanged = nextPhone !== profile.phone;
    if (!fullNameChanged && !phoneChanged) {
      return { user: toPublicProfile(profile) };
    }

    const phoneConflict = new ConflictException({
      code: 'PHONE_IN_USE',
      message: 'This phone number is already linked to another Ruvlora account.',
    });

    if (phoneChanged && nextPhone) {
      const owner = await this.repo.findProfileByPhone(nextPhone);
      if (owner && owner.id !== profile.id) {
        throw phoneConflict;
      }
    }

    let updated: CustomerProfile | null;
    try {
      updated = await this.repo.updateProfileDetails({
        userId: profile.id,
        fullName,
        phone: nextPhone,
        phoneChanged,
        now,
      });
    } catch (err) {
      // Concurrent claim of the same number between the pre-check and the write
      if (isUniqueViolation(err)) {
        throw phoneConflict;
      }
      throw err;
    }

    if (!updated) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Account is unavailable or unverified.',
      });
    }

    await this.securityService.recordAuditEvent({
      userId: updated.id,
      sessionId: user.sessionId ?? null,
      appScope: 'web',
      eventType: 'profile_updated',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { fullNameChanged, phoneChanged },
    });

    return { user: toPublicProfile(updated) };
  }

  /** Account id of a signed-in, verified, unlocked customer with a live session; else 401. */
  async requireActiveProfileId(user: AuthenticatedUser): Promise<string> {
    return (await this.loadActiveCustomerProfile(user, new Date())).id;
  }

  private async loadActiveCustomerProfile(
    user: AuthenticatedUser,
    now: Date,
  ): Promise<CustomerProfile> {
    if (user.sessionId) {
      const session = await this.repo.findSessionById(user.sessionId, 'web');
      if (!session || session.revokedAt !== null || session.expiresAt.getTime() <= now.getTime()) {
        throw new UnauthorizedException({
          code: 'SESSION_REVOKED',
          message: 'Your session is no longer active. Please sign in again.',
        });
      }
    }

    const profile = await this.repo.findProfileById(user.id);
    if (
      !profile ||
      !profile.emailVerifiedAt ||
      profile.isLocked ||
      (profile.lockedUntil && profile.lockedUntil.getTime() > now.getTime())
    ) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Account is unavailable or unverified.',
      });
    }

    return profile;
  }
}
