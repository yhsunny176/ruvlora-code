import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '../../database';
import {
  adminTrustedDevices,
  adminUsers,
  authSessions,
  authTokens,
  type AdminUser,
  type AuthAppScope,
  type AuthSession,
  type AuthToken,
} from '../../database/schema';
import * as sessions from './auth-sessions.repository';

export const ADMIN_AUTH_REPO_PORT = Symbol('ADMIN_AUTH_REPO_PORT');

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

  readonly createSession = sessions.createSession;
  readonly rotateSessionAtomic = (params: {
    currentSessionId: string;
    now: Date;
    nextSession: Omit<sessions.RotatedAuthSession, 'appScope'>;
  }) =>
    sessions.rotateSessionAtomic({
      ...params,
      nextSession: { ...params.nextSession, appScope: 'admin' },
    });
  readonly revokeSessionFamily = sessions.revokeSessionFamily;

  findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null> {
    return sessions.findSessionByTokenHash(tokenHash, 'admin');
  }

  findSessionById(id: string): Promise<AuthSession | null> {
    return sessions.findSessionById(id, 'admin');
  }

  revokeSessionByTokenHash(tokenHash: string, now: Date): Promise<AuthSession | null> {
    return sessions.revokeSessionByTokenHash(tokenHash, 'admin', now);
  }

  revokeAllAdminSessions(adminId: string, now: Date): Promise<number> {
    return sessions.revokeAllUserSessions(adminId, 'admin', now);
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
