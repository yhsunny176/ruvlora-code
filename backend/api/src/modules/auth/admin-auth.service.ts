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
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '../../database';
import {
  adminTrustedDevices,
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
  ADMIN_TRUSTED_DEVICE_TTL_SECONDS,
  buildAccessCookie,
  buildAdminMfaChallengeCookie,
  buildAdminTrustedDeviceCookie,
  buildAuthCookiePair,
  buildClearAdminMfaChallengeCookie,
  buildClearAdminTrustedDeviceCookie,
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
  /** This session passed a two-factor check (code or remembered device). */
  mfaVerified: boolean;
  /** The admin's own setting: false = password-only sign-in. */
  mfaEnabled: boolean;
  mfaEnrolledAt: string | null;
  trustedDeviceCount?: number | undefined;
}

export type AdminLoginResult =
  | { mfaRequired: true; enrollmentRequired: boolean; challengeCookie: string }
  | { mfaRequired: false; admin: AdminPublicProfile; cookies: string[] };

export interface AdminMfaSetupPayload {
  secret: string;
  manualSetupCode: string;
  otpauthUri: string;
  issuer: string;
  accountEmail: string;
}

const MFA_ISSUER = 'Ruvlora Admin';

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
      mfaVerified: boolean;
      ipAddress?: string | null | undefined;
      userAgent?: string | null | undefined;
      expiresAt: Date;
    };
  }): Promise<AuthSession | null>;
  revokeSessionByTokenHash(tokenHash: string, now: Date): Promise<AuthSession | null>;
  revokeSessionFamily(familyId: string, now: Date): Promise<number>;
  revokeAllAdminSessions(adminId: string, now: Date): Promise<number>;
  /** Two-factor off: clears the authenticator secret so turning it back on needs a new setup. */
  disableMfa(adminId: string, now: Date): Promise<AdminUser | null>;
  /** Stores the not-yet-confirmed secret; only while two-factor is off. */
  savePendingTotpSecret(params: {
    adminId: string;
    totpSecretEncrypted: string;
    now: Date;
  }): Promise<boolean>;
  /** Two-factor on, using the pending secret. Null when it was already on or nothing is pending. */
  enableMfa(adminId: string, now: Date): Promise<AdminUser | null>;
  markSessionMfaVerified(sessionId: string): Promise<void>;
  createTrustedDevice(input: {
    adminId: string;
    tokenHash: string;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    expiresAt: Date;
  }): Promise<void>;
  /** True (and stamps last use) when the token is a live remembered device of this admin. */
  useTrustedDevice(params: { adminId: string; tokenHash: string; now: Date }): Promise<boolean>;
  revokeTrustedDevices(adminId: string, now: Date): Promise<number>;
  countActiveTrustedDevices(adminId: string, now: Date): Promise<number>;
}

export class DrizzleAdminAuthRepository implements AdminAuthRepositoryPort {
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
          mfaVerified: params.nextSession.mfaVerified,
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

  async disableMfa(adminId: string, now: Date): Promise<AdminUser | null> {
    const rows = await db
      .update(adminUsers)
      .set({ mfaEnabled: false, totpSecretEncrypted: null, mfaEnrolledAt: null, updatedAt: now })
      .where(eq(adminUsers.id, adminId))
      .returning();
    return rows[0] ?? null;
  }

  async savePendingTotpSecret(params: {
    adminId: string;
    totpSecretEncrypted: string;
    now: Date;
  }): Promise<boolean> {
    const rows = await db
      .update(adminUsers)
      .set({ totpSecretEncrypted: params.totpSecretEncrypted, updatedAt: params.now })
      .where(and(eq(adminUsers.id, params.adminId), eq(adminUsers.mfaEnabled, false)))
      .returning({ id: adminUsers.id });
    return rows.length > 0;
  }

  async enableMfa(adminId: string, now: Date): Promise<AdminUser | null> {
    const rows = await db
      .update(adminUsers)
      .set({ mfaEnabled: true, mfaEnrolledAt: now, updatedAt: now })
      .where(
        and(
          eq(adminUsers.id, adminId),
          eq(adminUsers.mfaEnabled, false),
          sql`${adminUsers.totpSecretEncrypted} is not null`,
        ),
      )
      .returning();
    return rows[0] ?? null;
  }

  async markSessionMfaVerified(sessionId: string): Promise<void> {
    await db
      .update(authSessions)
      .set({ mfaVerified: true })
      .where(and(eq(authSessions.id, sessionId), eq(authSessions.appScope, 'admin')));
  }

  async createTrustedDevice(input: {
    adminId: string;
    tokenHash: string;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    expiresAt: Date;
  }): Promise<void> {
    await db.insert(adminTrustedDevices).values({
      adminId: input.adminId,
      tokenHash: input.tokenHash,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      expiresAt: input.expiresAt,
    });
  }

  async useTrustedDevice(params: {
    adminId: string;
    tokenHash: string;
    now: Date;
  }): Promise<boolean> {
    const rows = await db
      .update(adminTrustedDevices)
      .set({ lastUsedAt: params.now })
      .where(
        and(
          eq(adminTrustedDevices.adminId, params.adminId),
          eq(adminTrustedDevices.tokenHash, params.tokenHash),
          isNull(adminTrustedDevices.revokedAt),
          gt(adminTrustedDevices.expiresAt, params.now),
        ),
      )
      .returning({ id: adminTrustedDevices.id });
    return rows.length > 0;
  }

  async revokeTrustedDevices(adminId: string, now: Date): Promise<number> {
    const rows = await db
      .update(adminTrustedDevices)
      .set({ revokedAt: now })
      .where(and(eq(adminTrustedDevices.adminId, adminId), isNull(adminTrustedDevices.revokedAt)))
      .returning({ id: adminTrustedDevices.id });
    return rows.length;
  }

  async countActiveTrustedDevices(adminId: string, now: Date): Promise<number> {
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(adminTrustedDevices)
      .where(
        and(
          eq(adminTrustedDevices.adminId, adminId),
          isNull(adminTrustedDevices.revokedAt),
          gt(adminTrustedDevices.expiresAt, now),
        ),
      );
    return rows[0]?.count ?? 0;
  }
}

function toAdminPublicProfile(
  admin: AdminUser,
  session: { mfaVerified: boolean; trustedDeviceCount?: number | undefined },
): AdminPublicProfile {
  return {
    id: admin.id,
    email: admin.email,
    fullName: admin.fullName,
    role: admin.role,
    mfaVerified: session.mfaVerified,
    mfaEnabled: admin.mfaEnabled,
    mfaEnrolledAt: admin.mfaEnrolledAt ? admin.mfaEnrolledAt.toISOString() : null,
    ...(session.trustedDeviceCount !== undefined
      ? { trustedDeviceCount: session.trustedDeviceCount }
      : {}),
  };
}

/** True when the admin's account is usable right now (active, not locked, two-factor consistent). */
function isAdminUsable(admin: AdminUser | null, now: Date): admin is AdminUser {
  return Boolean(
    admin &&
    admin.isActive &&
    !admin.isLocked &&
    !(admin.lockedUntil && admin.lockedUntil.getTime() > now.getTime()) &&
    (!admin.mfaEnabled || admin.mfaEnrolledAt),
  );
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

  /** New session family + cookies. `mfaVerified` false = password-only (two-factor off). */
  private async issueAdminSession(
    admin: AdminUser,
    params: { rememberMe: boolean; mfaVerified: boolean; meta: RequestMetadata; now: Date },
  ): Promise<{ session: AuthSession; cookies: [string, string] }> {
    const { rawToken, tokenHash } = this.securityService.generateOpaqueToken(32);
    const session = await this.repo.createSession({
      userId: admin.id,
      appScope: 'admin',
      familyId: randomUUID(),
      tokenHash,
      rememberMe: params.rememberMe,
      mfaVerified: params.mfaVerified,
      ipAddress: params.meta.ipAddress,
      userAgent: params.meta.userAgent,
      expiresAt: computeSessionExpiresAt('admin', params.rememberMe, params.now),
    });
    const accessToken = await this.signAdminAccessToken(admin, session.id, params.mfaVerified);
    const cookies = buildAuthCookiePair({
      scope: 'admin',
      accessToken,
      refreshToken: rawToken,
      rememberMe: params.rememberMe,
    });
    return { session, cookies };
  }

  private signAdminAccessToken(
    admin: AdminUser,
    sessionId: string,
    mfaVerified: boolean,
  ): Promise<string> {
    return this.authService.signAccessToken({
      sub: admin.id,
      appScope: 'admin',
      role: admin.role,
      sessionId,
      email: admin.email,
      aal: mfaVerified ? 'aal2' : 'aal1',
      mfaOff: !mfaVerified,
    });
  }

  private async loadUsableAdmin(adminId: string): Promise<AdminUser> {
    const admin = await this.repo.findAdminById(adminId);
    if (!isAdminUsable(admin, new Date())) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Admin account is unavailable.',
      });
    }
    return admin;
  }

  async login(
    dto: AdminLoginInput,
    meta: RequestMetadata,
    rawTrustedDeviceToken: string | null = null,
  ): Promise<AdminLoginResult> {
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

    // Two-factor off: the password is enough.
    if (!admin.mfaEnabled) {
      const { session, cookies } = await this.issueAdminSession(admin, {
        rememberMe: dto.rememberMe,
        mfaVerified: false,
        meta,
        now,
      });
      await this.securityService.recordAuditEvent({
        userId: admin.id,
        sessionId: session.id,
        appScope: 'admin',
        eventType: 'login_success',
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadataJson: { method: 'password_only', role: admin.role },
      });
      return {
        mfaRequired: false,
        admin: toAdminPublicProfile(admin, { mfaVerified: false }),
        cookies: [...cookies, buildClearAdminMfaChallengeCookie()],
      };
    }

    // A remembered device of this admin stands in for the code.
    if (admin.mfaEnrolledAt && rawTrustedDeviceToken) {
      const trusted = await this.repo.useTrustedDevice({
        adminId: admin.id,
        tokenHash: this.securityService.hashSha256(rawTrustedDeviceToken.trim()),
        now,
      });
      if (trusted) {
        const { session, cookies } = await this.issueAdminSession(admin, {
          rememberMe: dto.rememberMe,
          mfaVerified: true,
          meta,
          now,
        });
        await this.securityService.recordAuditEvent({
          userId: admin.id,
          sessionId: session.id,
          appScope: 'admin',
          eventType: 'trusted_device_used',
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadataJson: { role: admin.role },
        });
        return {
          mfaRequired: false,
          admin: toAdminPublicProfile(admin, { mfaVerified: true }),
          cookies: [...cookies, buildClearAdminMfaChallengeCookie()],
        };
      }
    }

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
    params: {
      rawChallengeToken: string | null;
      code: string;
      rememberDevice?: boolean | undefined;
    },
    meta: RequestMetadata,
  ): Promise<{ admin: AdminPublicProfile; cookies: string[] }> {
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
    const { session, cookies } = await this.issueAdminSession(finalAdmin, {
      rememberMe,
      mfaVerified: true,
      meta,
      now,
    });

    const extraCookies: string[] = [];
    if (params.rememberDevice) {
      const device = this.securityService.generateOpaqueToken(32);
      await this.repo.createTrustedDevice({
        adminId: finalAdmin.id,
        tokenHash: device.tokenHash,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt: new Date(now.getTime() + ADMIN_TRUSTED_DEVICE_TTL_SECONDS * 1000),
      });
      extraCookies.push(buildAdminTrustedDeviceCookie(device.rawToken));
    }

    await this.securityService.recordAuditEvent({
      userId: finalAdmin.id,
      sessionId: session.id,
      appScope: 'admin',
      eventType: 'mfa_verified',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: {
        rememberMe,
        rememberDevice: Boolean(params.rememberDevice),
        role: finalAdmin.role,
      },
    });

    return {
      admin: toAdminPublicProfile(finalAdmin, { mfaVerified: true }),
      cookies: [...cookies, buildClearAdminMfaChallengeCookie(), ...extraCookies],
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

    if (session.expiresAt.getTime() <= now.getTime()) {
      await this.repo.revokeSessionByTokenHash(tokenHash, now);
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Admin session has expired.',
      });
    }

    const admin = await this.repo.findAdminById(session.userId);
    if (!isAdminUsable(admin, now)) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      throw new UnauthorizedException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'Admin account is no longer active.',
      });
    }

    // A password-only session ends once the admin turns two-factor back on.
    if (!session.mfaVerified && admin.mfaEnabled) {
      await this.repo.revokeSessionFamily(session.familyId, now);
      throw new UnauthorizedException({
        code: 'MFA_REQUIRED',
        message: 'Two-factor is now on for this account. Please sign in again.',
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
        mfaVerified: session.mfaVerified,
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

    const nextAccessToken = await this.signAdminAccessToken(
      admin,
      rotatedChild.id,
      session.mfaVerified,
    );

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
  ): Promise<{ loggedOut: true; allDevices: true; cookies: string[] }> {
    const now = new Date();
    const revokedCount = await this.repo.revokeAllAdminSessions(user.id, now);
    const revokedDevices = await this.repo.revokeTrustedDevices(user.id, now);

    await this.securityService.recordAuditEvent({
      userId: user.id,
      sessionId: user.sessionId ?? null,
      appScope: 'admin',
      eventType: 'logout_all',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { revokedCount, revokedDevices },
    });

    const [clearAt, clearRt] = buildClearAuthCookies('admin');
    return {
      loggedOut: true,
      allDevices: true,
      cookies: [
        clearAt,
        clearRt,
        buildClearAdminMfaChallengeCookie(),
        buildClearAdminTrustedDeviceCookie(),
      ],
    };
  }

  /** Account page: turn two-factor off after re-checking the password. */
  async disableMfa(
    user: AuthenticatedUser,
    password: string,
    meta: RequestMetadata,
  ): Promise<{ admin: AdminPublicProfile; cookies: string[] }> {
    const admin = await this.loadUsableAdmin(user.id);
    const now = new Date();
    const mfaVerified = user.aal === 'aal2';

    await this.securityService.assertNotLockedOut({
      scope: 'admin_login',
      ipAddress: meta.ipAddress,
      identifier: admin.email,
    });
    if (!(await this.securityService.verifyPassword(password, admin.passwordHash))) {
      await this.securityService.recordFailedAttempt({
        scope: 'admin_login',
        appScope: 'admin',
        ipAddress: meta.ipAddress,
        identifier: admin.email,
        userId: admin.id,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException({
        code: 'INVALID_PASSWORD',
        message: 'That password is not correct.',
      });
    }
    await this.securityService.clearFailedAttempts({
      scope: 'admin_login',
      ipAddress: meta.ipAddress,
      identifier: admin.email,
    });

    if (!admin.mfaEnabled) {
      return {
        admin: toAdminPublicProfile(admin, { mfaVerified, trustedDeviceCount: 0 }),
        cookies: [],
      };
    }

    const updated = (await this.repo.disableMfa(admin.id, now)) ?? admin;
    const revokedDevices = await this.repo.revokeTrustedDevices(admin.id, now);
    await this.securityService.recordAuditEvent({
      userId: admin.id,
      sessionId: user.sessionId ?? null,
      appScope: 'admin',
      eventType: 'mfa_disabled',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { revokedDevices },
    });

    return {
      admin: toAdminPublicProfile(updated, { mfaVerified, trustedDeviceCount: 0 }),
      cookies: [buildClearAdminTrustedDeviceCookie()],
    };
  }

  /** Account page: start turning two-factor on. Repeat calls return the same pending secret. */
  async setupMfa(user: AuthenticatedUser): Promise<AdminMfaSetupPayload> {
    const admin = await this.loadUsableAdmin(user.id);
    if (admin.mfaEnabled) {
      throw new ConflictException({
        code: 'MFA_ALREADY_ENABLED',
        message: 'Two-factor is already on for this account.',
      });
    }

    const key = this.resolveTotpEncryptionKey();
    let secret: string;
    if (admin.totpSecretEncrypted) {
      secret = decryptTotpSecret(admin.totpSecretEncrypted, key);
    } else {
      secret = generateTotpSecret();
      const saved = await this.repo.savePendingTotpSecret({
        adminId: admin.id,
        totpSecretEncrypted: encryptTotpSecret(secret, key),
        now: new Date(),
      });
      if (!saved) {
        throw new ConflictException({
          code: 'MFA_ALREADY_ENABLED',
          message: 'Two-factor is already on for this account.',
        });
      }
    }

    return {
      secret,
      manualSetupCode: formatManualSetupKey(secret),
      otpauthUri: buildOtpAuthUri({
        secretBase32: secret,
        accountEmail: admin.email,
        issuer: MFA_ISSUER,
      }),
      issuer: MFA_ISSUER,
      accountEmail: admin.email,
    };
  }

  /** Account page: confirm the authenticator code; the current session becomes two-factor verified. */
  async enableMfa(
    user: AuthenticatedUser,
    code: string,
    meta: RequestMetadata,
  ): Promise<{ admin: AdminPublicProfile; cookies: string[] }> {
    const admin = await this.loadUsableAdmin(user.id);
    if (admin.mfaEnabled) {
      throw new ConflictException({
        code: 'MFA_ALREADY_ENABLED',
        message: 'Two-factor is already on for this account.',
      });
    }
    if (!admin.totpSecretEncrypted || !user.sessionId) {
      throw new BadRequestException({
        code: 'MFA_SETUP_REQUIRED',
        message: 'Start the authenticator setup first.',
      });
    }

    const now = new Date();
    await this.securityService.assertNotLockedOut({
      scope: 'admin_mfa',
      ipAddress: meta.ipAddress,
      identifier: admin.id,
      now,
    });
    const secret = decryptTotpSecret(admin.totpSecretEncrypted, this.resolveTotpEncryptionKey());
    if (!verifyTotpCode(secret, code, now.getTime())) {
      const failure = await this.securityService.recordFailedAttempt({
        scope: 'admin_mfa',
        appScope: 'admin',
        ipAddress: meta.ipAddress,
        identifier: admin.id,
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
        metadataJson: { failedCount: failure.failedCount, context: 'enable' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_TOTP_CODE',
        message: 'Invalid 6-digit authenticator code.',
      });
    }

    const enabled = await this.repo.enableMfa(admin.id, now);
    if (!enabled) {
      throw new ConflictException({
        code: 'MFA_ALREADY_ENABLED',
        message: 'Two-factor is already on for this account.',
      });
    }
    await this.securityService.clearFailedAttempts({
      scope: 'admin_mfa',
      ipAddress: meta.ipAddress,
      identifier: admin.id,
    });
    await this.repo.markSessionMfaVerified(user.sessionId);
    await this.securityService.recordAuditEvent({
      userId: admin.id,
      sessionId: user.sessionId,
      appScope: 'admin',
      eventType: 'mfa_enrolled',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { context: 'account_page' },
    });

    const session = await this.repo.findSessionById(user.sessionId);
    const accessToken = await this.signAdminAccessToken(enabled, user.sessionId, true);
    return {
      admin: toAdminPublicProfile(enabled, { mfaVerified: true }),
      cookies: [
        buildAccessCookie({
          scope: 'admin',
          accessToken,
          rememberMe: session?.rememberMe ?? false,
        }),
      ],
    };
  }

  /** Account page: forget every remembered device; current sessions stay signed in. */
  async revokeTrustedDevices(
    user: AuthenticatedUser,
    meta: RequestMetadata,
  ): Promise<{ revokedCount: number; cookies: string[] }> {
    const revokedCount = await this.repo.revokeTrustedDevices(user.id, new Date());
    await this.securityService.recordAuditEvent({
      userId: user.id,
      sessionId: user.sessionId ?? null,
      appScope: 'admin',
      eventType: 'trusted_devices_revoked',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadataJson: { revokedCount },
    });
    return { revokedCount, cookies: [buildClearAdminTrustedDeviceCookie()] };
  }

  async getCurrentAdmin(user: AuthenticatedUser): Promise<{ admin: AdminPublicProfile }> {
    const now = new Date();
    const admin = await this.loadUsableAdmin(user.id);

    let mfaVerified = user.aal === 'aal2';
    if (user.sessionId) {
      const session = await this.repo.findSessionById(user.sessionId);
      if (
        !session ||
        (!session.mfaVerified && admin.mfaEnabled) ||
        session.revokedAt !== null ||
        session.expiresAt.getTime() <= now.getTime()
      ) {
        throw new UnauthorizedException({
          code: 'SESSION_REVOKED',
          message: 'Admin session is no longer active. Please sign in again.',
        });
      }
      mfaVerified = session.mfaVerified;
    }

    const trustedDeviceCount = await this.repo.countActiveTrustedDevices(admin.id, now);
    return { admin: toAdminPublicProfile(admin, { mfaVerified, trustedDeviceCount }) };
  }
}
