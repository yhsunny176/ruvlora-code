import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { AdminLoginSchema } from '@ruvlora/shared';
import type { z } from 'zod';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../../database';
import {
  adminUsers,
  authSessions,
  authTokens,
  type AdminRole,
  type AdminUser,
  type AuthAppScope,
  type AuthSession,
  type AuthToken,
} from '../../database/schema';
import { AntiFraudService } from '../orders/anti-fraud.service';
import {
  buildAdminMfaChallengeCookie,
  buildAuthCookiePair,
  buildClearAdminMfaChallengeCookie,
  buildClearAuthCookies,
  computeSessionExpiresAt,
} from './auth-cookies.util';
import { AuthSecurityService, MFA_CHALLENGE_TTL_MS } from './auth-security.service';
import { AuthService } from './auth.service';
import type { RequestMetadata } from './customer-auth.service';
import type { AuthenticatedUser } from './roles.decorator';
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  formatManualSetupKey,
  generateTotpSecret,
  verifyTotpCode,
} from './totp.util';

export const ADMIN_AUTH_REPO_PORT = Symbol('ADMIN_AUTH_REPO_PORT');

export type AdminLoginInput = z.infer<typeof AdminLoginSchema>;

const DEV_TOTP_FALLBACK_KEY = 'ruvlora_dev_only_totp_encryption_key_do_not_use_in_production';

export interface AdminPublicProfile {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  mfaVerified: boolean;
  mfaEnrolledAt: string | null;
}

export interface AdminAuthRepositoryPort {
  findAdminByEmail(email: string): Promise<AdminUser | null>;
  findAdminById(id: string): Promise<AdminUser | null>;
  createBootstrapOwnerIfMissing(input: {
    email: string;
    passwordHash: string;
    fullName: string;
  }): Promise<AdminUser>;
  findActiveMfaChallenge(tokenHash: string, now: Date): Promise<AuthToken | null>;
  updateMfaChallengeMetadata(tokenId: string, metadataJson: Record<string, unknown>): Promise<void>;
  saveInitialTotpEnrollment(params: {
    adminId: string;
    totpSecretEncrypted: string;
    now: Date;
  }): Promise<AdminUser | null>;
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
  findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null>;
  findSessionById(id: string): Promise<AuthSession | null>;
  rotateSessionAtomic(params: {
    currentSessionId: string;
    now: Date;
    nextSession: {
      userId: string;
      familyId: string;
      tokenHash: string;
      parentTokenHash: string;
      rememberMe: boolean;
      ipAddress?: string | null | undefined;
      userAgent?: string | null | undefined;
      expiresAt: Date;
    };
  }): Promise<AuthSession | null>;
  revokeSessionByTokenHash(tokenHash: string, now: Date): Promise<AuthSession | null>;
  revokeSessionFamily(familyId: string, now: Date): Promise<number>;
  revokeAllAdminSessions(adminId: string, now: Date): Promise<number>;
}

class DrizzleAdminAuthRepository implements AdminAuthRepositoryPort {
  async findAdminByEmail(email: string): Promise<AdminUser | null> {
    const rows = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
    return rows[0] ?? null;
  }

  async findAdminById(id: string): Promise<AdminUser | null> {
    const rows = await db.select().from(adminUsers).where(eq(adminUsers.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async createBootstrapOwnerIfMissing(input: {
    email: string;
    passwordHash: string;
    fullName: string;
  }): Promise<AdminUser> {
    const existing = await this.findAdminByEmail(input.email);
    if (existing) {
      return existing;
    }

    const inserted = await db
      .insert(adminUsers)
      .values({
        email: input.email,
        passwordHash: input.passwordHash,
        fullName: input.fullName,
        role: 'owner',
        isActive: true,
      })
      .onConflictDoNothing({ target: adminUsers.email })
      .returning();

    if (inserted[0]) {
      return inserted[0];
    }

    const fallback = await this.findAdminByEmail(input.email);
    if (!fallback) {
      throw new Error('Failed to bootstrap owner admin account');
    }
    return fallback;
  }

  async findActiveMfaChallenge(tokenHash: string, now: Date): Promise<AuthToken | null> {
    const rows = await db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.tokenHash, tokenHash),
          eq(authTokens.appScope, 'admin'),
          eq(authTokens.purpose, 'mfa_challenge'),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, now),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async updateMfaChallengeMetadata(
    tokenId: string,
    metadataJson: Record<string, unknown>,
  ): Promise<void> {
    await db.update(authTokens).set({ metadataJson }).where(eq(authTokens.id, tokenId));
  }

  async saveInitialTotpEnrollment(params: {
    adminId: string;
    totpSecretEncrypted: string;
    now: Date;
  }): Promise<AdminUser | null> {
    const rows = await db
      .update(adminUsers)
      .set({
        totpSecretEncrypted: params.totpSecretEncrypted,
        mfaEnrolledAt: params.now,
        updatedAt: params.now,
      })
      .where(and(eq(adminUsers.id, params.adminId), isNull(adminUsers.mfaEnrolledAt)))
      .returning();
    return rows[0] ?? null;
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
      throw new Error('Failed to insert admin auth session');
    }
    return rows[0];
  }

  async findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null> {
    const rows = await db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.tokenHash, tokenHash), eq(authSessions.appScope, 'admin')))
      .limit(1);
    return rows[0] ?? null;
  }

  async findSessionById(id: string): Promise<AuthSession | null> {
    const rows = await db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.id, id), eq(authSessions.appScope, 'admin')))
      .limit(1);
    return rows[0] ?? null;
  }

  async rotateSessionAtomic(params: {
    currentSessionId: string;
    now: Date;
    nextSession: {
      userId: string;
      familyId: string;
      tokenHash: string;
      parentTokenHash: string;
      rememberMe: boolean;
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
            eq(authSessions.appScope, 'admin'),
            isNull(authSessions.rotatedAt),
            isNull(authSessions.revokedAt),
            gt(authSessions.expiresAt, params.now),
          ),
        )
        .returning();

      if (!marked[0]) {
        return null;
      }

      const inserted = await tx
        .insert(authSessions)
        .values({
          userId: params.nextSession.userId,
          appScope: 'admin',
          familyId: params.nextSession.familyId,
          parentSessionId: marked[0].id,
          tokenHash: params.nextSession.tokenHash,
          parentTokenHash: params.nextSession.parentTokenHash,
          rememberMe: params.nextSession.rememberMe,
          mfaVerified: true,
          ipAddress: params.nextSession.ipAddress ?? null,
          userAgent: params.nextSession.userAgent ?? null,
          expiresAt: params.nextSession.expiresAt,
        })
        .returning();

      return inserted[0] ?? null;
    });
  }

  async revokeSessionByTokenHash(tokenHash: string, now: Date): Promise<AuthSession | null> {
    const rows = await db
      .update(authSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(authSessions.tokenHash, tokenHash),
          eq(authSessions.appScope, 'admin'),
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

  async revokeAllAdminSessions(adminId: string, now: Date): Promise<number> {
    const rows = await db
      .update(authSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(authSessions.userId, adminId),
          eq(authSessions.appScope, 'admin'),
          isNull(authSessions.revokedAt),
        ),
      )
      .returning({ id: authSessions.id });
    return rows.length;
  }
}

function toAdminPublicProfile(admin: AdminUser): AdminPublicProfile {
  return {
    id: admin.id,
    email: admin.email,
    fullName: admin.fullName,
    role: admin.role,
    mfaVerified: true,
    mfaEnrolledAt: admin.mfaEnrolledAt ? admin.mfaEnrolledAt.toISOString() : null,
  };
}

@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);
  private readonly repo: AdminAuthRepositoryPort;

  constructor(
    private readonly authService: AuthService,
    private readonly securityService: AuthSecurityService,
    private readonly antiFraudService: AntiFraudService,
    @Optional() private readonly configService?: ConfigService,
    @Optional() @Inject(ADMIN_AUTH_REPO_PORT) repo?: AdminAuthRepositoryPort,
  ) {
    this.repo = repo ?? new DrizzleAdminAuthRepository();
  }

  private resolveTotpEncryptionKey(): string {
    const configured =
      this.configService?.get<string>('AUTH_TOTP_ENCRYPTION_KEY') ||
      process.env.AUTH_TOTP_ENCRYPTION_KEY ||
      this.configService?.get<string>('AUTH_JWT_SECRET') ||
      process.env.AUTH_JWT_SECRET ||
      '';

    if (configured.length >= 32) {
      return configured;
    }

    if (process.env.NODE_ENV === 'production') {
      this.logger.error('AUTH_JWT_SECRET / AUTH_TOTP_ENCRYPTION_KEY missing in production');
      throw new InternalServerErrorException('Admin MFA encryption secret is misconfigured');
    }

    return configured || DEV_TOTP_FALLBACK_KEY;
  }

  private async ensureBootstrapOwnerIfConfigured(candidateEmail: string): Promise<void> {
    const bootstrapEmail = (
      this.configService?.get<string>('ADMIN_BOOTSTRAP_EMAIL') ||
      process.env.ADMIN_BOOTSTRAP_EMAIL ||
      ''
    )
      .trim()
      .toLowerCase();
    const bootstrapPassword =
      this.configService?.get<string>('ADMIN_BOOTSTRAP_PASSWORD') ||
      process.env.ADMIN_BOOTSTRAP_PASSWORD ||
      '';

    if (!bootstrapEmail || !bootstrapPassword || bootstrapEmail !== candidateEmail) {
      return;
    }

    const existing = await this.repo.findAdminByEmail(bootstrapEmail);
    if (existing) {
      return;
    }

    const passwordHash = await this.securityService.hashPassword(bootstrapPassword);
    await this.repo.createBootstrapOwnerIfMissing({
      email: bootstrapEmail,
      passwordHash,
      fullName: 'Ruvlora Owner',
    });
    this.logger.log(`Provisioned initial owner account for ${bootstrapEmail}`);
  }

  async login(
    dto: AdminLoginInput,
    meta: RequestMetadata,
  ): Promise<{
    mfaRequired: true;
    enrollmentRequired: boolean;
    challengeCookie: string;
  }> {
    const email = dto.email.trim().toLowerCase();

    await this.securityService.assertNotLockedOut({
      scope: 'admin_login',
      ipAddress: meta.ipAddress,
      identifier: email,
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

    await this.ensureBootstrapOwnerIfConfigured(email);

    const admin = await this.repo.findAdminByEmail(email);
    if (!admin || !admin.isActive) {
      await this.securityService.equalizeDummyPasswordVerify(dto.password);
      await this.securityService.recordFailedAttempt({
        scope: 'admin_login',
        appScope: 'admin',
        ipAddress: meta.ipAddress,
        identifier: email,
        userAgent: meta.userAgent,
      });
      await this.securityService.recordAuditEvent({
        appScope: 'admin',
        eventType: 'login_failed',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { reason: 'unknown_or_inactive_admin' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid admin email or password.',
      });
    }

    const passwordMatches = await this.securityService.verifyPassword(
      dto.password,
      admin.passwordHash,
    );
    if (!passwordMatches) {
      await this.securityService.recordFailedAttempt({
        scope: 'admin_login',
        appScope: 'admin',
        ipAddress: meta.ipAddress,
        identifier: email,
        userId: admin.id,
        userAgent: meta.userAgent,
      });
      await this.securityService.recordAuditEvent({
        userId: admin.id,
        appScope: 'admin',
        eventType: 'login_failed',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { reason: 'invalid_password' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid admin email or password.',
      });
    }

    const now = new Date();
    if (admin.isLocked || (admin.lockedUntil && admin.lockedUntil.getTime() > now.getTime())) {
      throw new ForbiddenException({
        code: 'ACCOUNT_LOCKED',
        message: 'This admin account is locked. Contact the store owner.',
      });
    }

    if (admin.role !== 'owner' && admin.role !== 'manager' && admin.role !== 'staff') {
      throw new ForbiddenException({
        code: 'INSUFFICIENT_ROLE',
        message: 'Unauthorized role for Operations Desk access.',
      });
    }

    await this.securityService.clearFailedAttempts({
      scope: 'admin_login',
      ipAddress: meta.ipAddress,
      identifier: email,
    });

    const challenge = await this.securityService.issueToken({
      userId: admin.id,
      appScope: 'admin',
      purpose: 'mfa_challenge',
      ttlMs: MFA_CHALLENGE_TTL_MS,
      metadataJson: { rememberMe: dto.rememberMe },
      now,
    });

    return {
      mfaRequired: true,
      enrollmentRequired: admin.mfaEnrolledAt === null,
      challengeCookie: buildAdminMfaChallengeCookie(challenge.rawToken),
    };
  }

  async enrollMfa(rawChallengeToken: string | null): Promise<{
    secret: string;
    manualSetupCode: string;
    otpauthUri: string;
    issuer: string;
    accountEmail: string;
  }> {
    if (!rawChallengeToken || rawChallengeToken.trim().length < 16) {
      throw new UnauthorizedException({
        code: 'MFA_CHALLENGE_REQUIRED',
        message: 'Sign in with your admin password first before enrolling TOTP MFA.',
      });
    }

    const now = new Date();
    const challengeHash = this.securityService.hashSha256(rawChallengeToken.trim());
    const challenge = await this.repo.findActiveMfaChallenge(challengeHash, now);
    if (!challenge) {
      throw new UnauthorizedException({
        code: 'MFA_CHALLENGE_EXPIRED',
        message: 'MFA verification window expired. Please sign in again.',
      });
    }

    const admin = await this.repo.findAdminById(challenge.userId);
    if (!admin || !admin.isActive) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Admin account is unavailable.',
      });
    }

    if (admin.mfaEnrolledAt !== null) {
      throw new ConflictException({
        code: 'MFA_ALREADY_ENROLLED',
        message: 'TOTP MFA is already enrolled on this admin account.',
      });
    }

    const existingMeta = challenge.metadataJson ?? {};
    const existingPendingEncrypted =
      typeof existingMeta['pendingTotpSecretEncrypted'] === 'string' &&
      existingMeta['pendingTotpSecretEncrypted'].length > 0
        ? existingMeta['pendingTotpSecretEncrypted']
        : null;

    const secret = existingPendingEncrypted
      ? decryptTotpSecret(existingPendingEncrypted, this.resolveTotpEncryptionKey())
      : generateTotpSecret();

    if (!existingPendingEncrypted) {
      const encrypted = encryptTotpSecret(secret, this.resolveTotpEncryptionKey());
      await this.repo.updateMfaChallengeMetadata(challenge.id, {
        ...existingMeta,
        pendingTotpSecretEncrypted: encrypted,
      });
    }

    return {
      secret,
      manualSetupCode: formatManualSetupKey(secret),
      otpauthUri: buildOtpAuthUri({
        secretBase32: secret,
        accountEmail: admin.email,
        issuer: 'Ruvlora Admin',
      }),
      issuer: 'Ruvlora Admin',
      accountEmail: admin.email,
    };
  }

  async verifyMfa(
    params: { rawChallengeToken: string | null; code: string },
    meta: RequestMetadata,
  ): Promise<{ admin: AdminPublicProfile; cookies: [string, string, string] }> {
    if (!params.rawChallengeToken || params.rawChallengeToken.trim().length < 16) {
      throw new UnauthorizedException({
        code: 'MFA_CHALLENGE_REQUIRED',
        message: 'MFA session challenge is missing or expired. Please sign in again.',
      });
    }

    const trimmedChallenge = params.rawChallengeToken.trim();
    const challengeHash = this.securityService.hashSha256(trimmedChallenge);
    const now = new Date();

    const challenge = await this.repo.findActiveMfaChallenge(challengeHash, now);
    if (!challenge) {
      throw new UnauthorizedException({
        code: 'MFA_CHALLENGE_EXPIRED',
        message: 'MFA challenge expired or invalidated. Please sign in with your password again.',
      });
    }

    await this.securityService.assertNotLockedOut({
      scope: 'admin_mfa',
      ipAddress: meta.ipAddress,
      identifier: challenge.id,
      now,
    });

    const admin = await this.repo.findAdminById(challenge.userId);
    if (!admin || !admin.isActive || admin.isLocked) {
      await this.securityService.consumeSingleUseToken({
        rawToken: trimmedChallenge,
        appScope: 'admin',
        purpose: 'mfa_challenge',
        now,
      });
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Admin account is unavailable.',
      });
    }

    const challengeMeta = challenge.metadataJson ?? {};
    const pendingEncrypted =
      typeof challengeMeta['pendingTotpSecretEncrypted'] === 'string'
        ? challengeMeta['pendingTotpSecretEncrypted']
        : null;
    const isInitialEnrollment = admin.mfaEnrolledAt === null;
    const activeEncryptedSecret = isInitialEnrollment
      ? pendingEncrypted
      : admin.totpSecretEncrypted;

    if (!activeEncryptedSecret) {
      throw new BadRequestException({
        code: 'MFA_NOT_ENROLLED',
        message: 'Enroll your authenticator app before verifying a 6-digit code.',
      });
    }

    const secretBase32 = decryptTotpSecret(activeEncryptedSecret, this.resolveTotpEncryptionKey());
    const validCode = verifyTotpCode(secretBase32, params.code, now.getTime());

    if (!validCode) {
      const failure = await this.securityService.recordFailedAttempt({
        scope: 'admin_mfa',
        appScope: 'admin',
        ipAddress: meta.ipAddress,
        identifier: challenge.id,
        userId: admin.id,
        userAgent: meta.userAgent,
        now,
      });

      await this.securityService.recordAuditEvent({
        userId: admin.id,
        appScope: 'admin',
        eventType: 'mfa_failed',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { failedCount: failure.failedCount },
      });

      // After 5 failed MFA attempts in 15m, invalidate the pending mfa_challenge forcing fresh password login
      if (failure.failedCount >= 5) {
        await this.securityService.consumeSingleUseToken({
          rawToken: trimmedChallenge,
          appScope: 'admin',
          purpose: 'mfa_challenge',
          now,
        });
        throw new UnauthorizedException({
          code: 'MFA_CHALLENGE_INVALIDATED',
          message: 'Too many invalid TOTP attempts. Please sign in with your password again.',
        });
      }

      throw new UnauthorizedException({
        code: 'INVALID_TOTP_CODE',
        message: 'Invalid 6-digit authenticator code.',
      });
    }

    const consumed = await this.securityService.consumeSingleUseToken({
      rawToken: trimmedChallenge,
      appScope: 'admin',
      purpose: 'mfa_challenge',
      now,
    });
    if (!consumed) {
      throw new UnauthorizedException({
        code: 'MFA_CHALLENGE_EXPIRED',
        message: 'MFA challenge has already been used.',
      });
    }

    let finalAdmin = admin;
    if (isInitialEnrollment) {
      const saved = await this.repo.saveInitialTotpEnrollment({
        adminId: admin.id,
        totpSecretEncrypted: activeEncryptedSecret,
        now,
      });
      if (!saved) {
        throw new ConflictException({
          code: 'MFA_ALREADY_ENROLLED',
          message: 'Authenticator enrollment already completed.',
        });
      }
      finalAdmin = saved;
      await this.securityService.recordAuditEvent({
        userId: admin.id,
        appScope: 'admin',
        eventType: 'mfa_enrolled',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    await this.securityService.clearFailedAttempts({
      scope: 'admin_mfa',
      ipAddress: meta.ipAddress,
      identifier: challenge.id,
    });

    const rememberMe = Boolean(challengeMeta['rememberMe']);
    const { rawToken: rawRefreshToken, tokenHash: refreshTokenHash } =
      this.securityService.generateOpaqueToken(32);
    const expiresAt = computeSessionExpiresAt('admin', rememberMe, now);

    const session = await this.repo.createSession({
      userId: finalAdmin.id,
      appScope: 'admin',
      familyId: randomUUID(),
      tokenHash: refreshTokenHash,
      rememberMe,
      mfaVerified: true,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      expiresAt,
    });

    const accessToken = await this.authService.signAccessToken({
      sub: finalAdmin.id,
      appScope: 'admin',
      role: finalAdmin.role,
      sessionId: session.id,
      email: finalAdmin.email,
      aal: 'aal2',
    });

    const [accessCookie, refreshCookie] = buildAuthCookiePair({
      scope: 'admin',
      accessToken,
      refreshToken: rawRefreshToken,
      rememberMe,
    });

    await this.securityService.recordAuditEvent({
      userId: finalAdmin.id,
      sessionId: session.id,
      appScope: 'admin',
      eventType: 'mfa_verified',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { rememberMe, role: finalAdmin.role },
    });

    return {
      admin: toAdminPublicProfile(finalAdmin),
      cookies: [accessCookie, refreshCookie, buildClearAdminMfaChallengeCookie()],
    };
  }

  async refreshSession(
    rawRefreshToken: string | null,
    meta: RequestMetadata,
  ): Promise<{ authenticated: true; cookies: [string, string] }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: 'MISSING_REFRESH_TOKEN',
        message: 'Admin session expired. Please sign in again.',
      });
    }

    const now = new Date();
    const tokenHash = this.securityService.hashSha256(rawRefreshToken);
    const session = await this.repo.findSessionByTokenHash(tokenHash);

    if (!session) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Admin session is invalid.',
      });
    }

    if (session.rotatedAt !== null || session.revokedAt !== null) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      await this.securityService.recordAuditEvent({
        userId: session.userId,
        sessionId: session.id,
        appScope: 'admin',
        eventType: 'refresh_reuse_detected',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { familyId: session.familyId },
      });
      throw new UnauthorizedException({
        code: 'SESSION_COMPROMISED',
        message: 'Admin session invalidated due to detected refresh token reuse.',
      });
    }

    if (!session.mfaVerified || session.expiresAt.getTime() <= now.getTime()) {
      await this.repo.revokeSessionByTokenHash(tokenHash, now);
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Admin session has expired.',
      });
    }

    const admin = await this.repo.findAdminById(session.userId);
    if (
      !admin ||
      !admin.isActive ||
      !admin.mfaEnrolledAt ||
      admin.isLocked ||
      (admin.lockedUntil && admin.lockedUntil.getTime() > now.getTime())
    ) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Admin account is no longer active.',
      });
    }

    const { rawToken: nextRawRefreshToken, tokenHash: nextRefreshTokenHash } =
      this.securityService.generateOpaqueToken(32);
    const nextExpiresAt = computeSessionExpiresAt('admin', session.rememberMe, now);

    const rotatedChild = await this.repo.rotateSessionAtomic({
      currentSessionId: session.id,
      now,
      nextSession: {
        userId: admin.id,
        familyId: session.familyId,
        tokenHash: nextRefreshTokenHash,
        parentTokenHash: session.tokenHash,
        rememberMe: session.rememberMe,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt: nextExpiresAt,
      },
    });

    if (!rotatedChild) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      throw new UnauthorizedException({
        code: 'SESSION_COMPROMISED',
        message: 'Admin session invalidated due to detected refresh token reuse.',
      });
    }

    const nextAccessToken = await this.authService.signAccessToken({
      sub: admin.id,
      appScope: 'admin',
      role: admin.role,
      sessionId: rotatedChild.id,
      email: admin.email,
      aal: 'aal2',
    });

    const cookies = buildAuthCookiePair({
      scope: 'admin',
      accessToken: nextAccessToken,
      refreshToken: nextRawRefreshToken,
      rememberMe: session.rememberMe,
    });

    await this.securityService.recordAuditEvent({
      userId: admin.id,
      sessionId: rotatedChild.id,
      appScope: 'admin',
      eventType: 'refresh_rotated',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { authenticated: true, cookies };
  }

  async logout(
    rawRefreshToken: string | null,
    meta: RequestMetadata,
  ): Promise<{ loggedOut: true; cookies: [string, string, string] }> {
    const now = new Date();
    if (rawRefreshToken) {
      const tokenHash = this.securityService.hashSha256(rawRefreshToken);
      const revoked = await this.repo.revokeSessionByTokenHash(tokenHash, now);
      if (revoked) {
        await this.securityService.recordAuditEvent({
          userId: revoked.userId,
          sessionId: revoked.id,
          appScope: 'admin',
          eventType: 'logout',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
      }
    }

    const [clearAt, clearRt] = buildClearAuthCookies('admin');
    return {
      loggedOut: true,
      cookies: [clearAt, clearRt, buildClearAdminMfaChallengeCookie()],
    };
  }

  async logoutAll(
    user: AuthenticatedUser,
    meta: RequestMetadata,
  ): Promise<{ loggedOut: true; allDevices: true; cookies: [string, string, string] }> {
    const now = new Date();
    const revokedCount = await this.repo.revokeAllAdminSessions(user.id, now);

    await this.securityService.recordAuditEvent({
      userId: user.id,
      sessionId: user.sessionId ?? null,
      appScope: 'admin',
      eventType: 'logout_all',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { revokedCount },
    });

    const [clearAt, clearRt] = buildClearAuthCookies('admin');
    return {
      loggedOut: true,
      allDevices: true,
      cookies: [clearAt, clearRt, buildClearAdminMfaChallengeCookie()],
    };
  }

  async getCurrentAdmin(user: AuthenticatedUser): Promise<{ admin: AdminPublicProfile }> {
    const now = new Date();

    if (user.sessionId) {
      const session = await this.repo.findSessionById(user.sessionId);
      if (
        !session ||
        !session.mfaVerified ||
        session.revokedAt !== null ||
        session.expiresAt.getTime() <= now.getTime()
      ) {
        throw new UnauthorizedException({
          code: 'SESSION_REVOKED',
          message: 'Admin session is no longer active. Please sign in again.',
        });
      }
    }

    const admin = await this.repo.findAdminById(user.id);
    if (
      !admin ||
      !admin.isActive ||
      !admin.mfaEnrolledAt ||
      admin.isLocked ||
      (admin.lockedUntil && admin.lockedUntil.getTime() > now.getTime())
    ) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Admin account is unavailable.',
      });
    }

    return { admin: toAdminPublicProfile(admin) };
  }
}
