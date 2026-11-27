import { HttpException, HttpStatus, Inject, Injectable, Optional } from '@nestjs/common';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { db } from '../../database';
import {
  authAttempts,
  authAuditLogs,
  authTokens,
  type AuthAppScope,
  type AuthAttempt,
  type AuthAttemptScope,
  type AuthAuditEventType,
  type AuthToken,
  type AuthTokenPurpose,
} from '../../database/schema';

const scryptAsync = promisify(scryptCb);

export const AUTH_DB_PORT = Symbol('AUTH_DB_PORT');

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const MFA_CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const SCRYPT_KEYLEN = 64;
const SENSITIVE_META_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'token',
  'rawtoken',
  'raw_token',
  'refreshtoken',
  'refresh_token',
  'accesstoken',
  'access_token',
  'secret',
  'totpsecret',
  'turnstiletoken',
]);

export interface AuthDatabasePort {
  insertToken(input: {
    userId: string;
    appScope: AuthAppScope;
    purpose: AuthTokenPurpose;
    tokenHash: string;
    singleUse: boolean;
    metadataJson?: Record<string, unknown> | undefined;
    expiresAt: Date;
  }): Promise<AuthToken>;

  consumeUnusedTokenAtomic(params: {
    tokenHash: string;
    appScope: AuthAppScope;
    purpose: AuthTokenPurpose;
    now: Date;
  }): Promise<AuthToken | null>;

  findAttemptsForKeys(params: {
    scope: AuthAttemptScope;
    ipAddress: string;
    identifierHash: string | null;
  }): Promise<AuthAttempt[]>;

  findAttemptBucket(params: {
    scope: AuthAttemptScope;
    ipAddress: string | null;
    identifierHash: string | null;
  }): Promise<AuthAttempt | null>;

  upsertAttemptBucket(params: {
    existingId?: string | undefined;
    scope: AuthAttemptScope;
    ipAddress: string;
    identifierHash: string | null;
    failedCount: number;
    lockedUntil: Date | null;
    windowStartedAt: Date;
    now: Date;
  }): Promise<AuthAttempt>;

  deleteAttemptBuckets(params: {
    scope: AuthAttemptScope;
    ipAddress: string;
    identifierHash: string | null;
  }): Promise<void>;

  insertAuditLog(input: {
    userId?: string | null | undefined;
    sessionId?: string | null | undefined;
    appScope: AuthAppScope;
    eventType: AuthAuditEventType;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    metadataJson?: Record<string, unknown> | null | undefined;
  }): Promise<void>;
}

class DrizzleAuthDatabaseAdapter implements AuthDatabasePort {
  async insertToken(input: {
    userId: string;
    appScope: AuthAppScope;
    purpose: AuthTokenPurpose;
    tokenHash: string;
    singleUse: boolean;
    metadataJson?: Record<string, unknown> | undefined;
    expiresAt: Date;
  }): Promise<AuthToken> {
    const rows = await db
      .insert(authTokens)
      .values({
        userId: input.userId,
        appScope: input.appScope,
        purpose: input.purpose,
        tokenHash: input.tokenHash,
        singleUse: input.singleUse,
        metadataJson: input.metadataJson ?? null,
        expiresAt: input.expiresAt,
      })
      .returning();

    if (!rows[0]) {
      throw new Error('Failed to persist auth token');
    }
    return rows[0];
  }

  async consumeUnusedTokenAtomic(params: {
    tokenHash: string;
    appScope: AuthAppScope;
    purpose: AuthTokenPurpose;
    now: Date;
  }): Promise<AuthToken | null> {
    const rows = await db
      .update(authTokens)
      .set({ usedAt: params.now })
      .where(
        and(
          eq(authTokens.tokenHash, params.tokenHash),
          eq(authTokens.appScope, params.appScope),
          eq(authTokens.purpose, params.purpose),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, params.now),
        ),
      )
      .returning();

    return rows[0] ?? null;
  }

  async findAttemptsForKeys(params: {
    scope: AuthAttemptScope;
    ipAddress: string;
    identifierHash: string | null;
  }): Promise<AuthAttempt[]> {
    const ipMatch = and(
      eq(authAttempts.scope, params.scope),
      isNull(authAttempts.identifierHash),
      eq(authAttempts.ipAddress, params.ipAddress),
    );

    if (!params.identifierHash) {
      return db.select().from(authAttempts).where(ipMatch);
    }

    const identifierMatch = and(
      eq(authAttempts.scope, params.scope),
      eq(authAttempts.identifierHash, params.identifierHash),
    );

    return db.select().from(authAttempts).where(or(ipMatch, identifierMatch));
  }

  async findAttemptBucket(params: {
    scope: AuthAttemptScope;
    ipAddress: string | null;
    identifierHash: string | null;
  }): Promise<AuthAttempt | null> {
    if (params.identifierHash !== null) {
      const rows = await db
        .select()
        .from(authAttempts)
        .where(
          and(
            eq(authAttempts.scope, params.scope),
            eq(authAttempts.identifierHash, params.identifierHash),
          ),
        )
        .limit(1);
      return rows[0] ?? null;
    }

    const rows = await db
      .select()
      .from(authAttempts)
      .where(
        and(
          eq(authAttempts.scope, params.scope),
          isNull(authAttempts.identifierHash),
          eq(authAttempts.ipAddress, params.ipAddress ?? '0.0.0.0'),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async upsertAttemptBucket(params: {
    existingId?: string | undefined;
    scope: AuthAttemptScope;
    ipAddress: string;
    identifierHash: string | null;
    failedCount: number;
    lockedUntil: Date | null;
    windowStartedAt: Date;
    now: Date;
  }): Promise<AuthAttempt> {
    if (params.existingId) {
      const updated = await db
        .update(authAttempts)
        .set({
          ipAddress: params.ipAddress,
          failedCount: params.failedCount,
          lockedUntil: params.lockedUntil,
          windowStartedAt: params.windowStartedAt,
          updatedAt: params.now,
        })
        .where(eq(authAttempts.id, params.existingId))
        .returning();

      if (updated[0]) {
        return updated[0];
      }
    }

    const inserted = await db
      .insert(authAttempts)
      .values({
        scope: params.scope,
        identifierHash: params.identifierHash,
        ipAddress: params.ipAddress,
        failedCount: params.failedCount,
        lockedUntil: params.lockedUntil,
        windowStartedAt: params.windowStartedAt,
        updatedAt: params.now,
      })
      .returning();

    if (!inserted[0]) {
      throw new Error('Failed to persist auth attempt bucket');
    }
    return inserted[0];
  }

  async deleteAttemptBuckets(params: {
    scope: AuthAttemptScope;
    ipAddress: string;
    identifierHash: string | null;
  }): Promise<void> {
    const ipMatch = and(
      eq(authAttempts.scope, params.scope),
      isNull(authAttempts.identifierHash),
      eq(authAttempts.ipAddress, params.ipAddress),
    );

    const condition = params.identifierHash
      ? or(
          ipMatch,
          and(
            eq(authAttempts.scope, params.scope),
            eq(authAttempts.identifierHash, params.identifierHash),
          ),
        )
      : ipMatch;

    await db.delete(authAttempts).where(condition);
  }

  async insertAuditLog(input: {
    userId?: string | null | undefined;
    sessionId?: string | null | undefined;
    appScope: AuthAppScope;
    eventType: AuthAuditEventType;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    metadataJson?: Record<string, unknown> | null | undefined;
  }): Promise<void> {
    await db.insert(authAuditLogs).values({
      userId: input.userId ?? null,
      sessionId: input.sessionId ?? null,
      appScope: input.appScope,
      eventType: input.eventType,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      metadataJson: input.metadataJson ?? null,
    });
  }
}

function getDefaultPurposeTtlMs(purpose: AuthTokenPurpose): number {
  switch (purpose) {
    case 'email_verify':
      return EMAIL_VERIFY_TTL_MS;
    case 'password_reset':
      return PASSWORD_RESET_TTL_MS;
    case 'mfa_challenge':
      return MFA_CHALLENGE_TTL_MS;
  }
}

function getScopeMaxAttempts(scope: AuthAttemptScope): number {
  switch (scope) {
    case 'web_login':
    case 'admin_login':
    case 'admin_mfa':
      return 5;
    case 'register':
    case 'forgot_password':
    case 'resend_verification':
      return 3;
  }
}

/**
 * Progressive exponential lockout (`1m` -> `5m` -> `15m`) once `failedCount` hits `threshold`.
 */
export function computeLockoutDurationMs(failedCount: number, threshold: number): number {
  if (failedCount < threshold) {
    return 0;
  }
  const step = failedCount - threshold;
  if (step === 0) {
    return 60_000; // 1 minute
  }
  if (step === 1) {
    return 5 * 60_000; // 5 minutes
  }
  return 15 * 60_000; // 15 minutes
}

function sanitizeAuditMetadata(
  raw: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!raw) {
    return null;
  }
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (SENSITIVE_META_KEYS.has(key.toLowerCase())) {
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

@Injectable()
export class AuthSecurityService {
  private readonly store: AuthDatabasePort;
  private dummyPasswordHashPromise: Promise<string> | null = null;

  constructor(@Optional() @Inject(AUTH_DB_PORT) store?: AuthDatabasePort) {
    this.store = store ?? new DrizzleAuthDatabaseAdapter();
  }

  hashSha256(raw: string): string {
    return createHash('sha256').update(raw, 'utf8').digest('hex');
  }

  hashIdentifier(identifier: string): string {
    return this.hashSha256(identifier.trim().toLowerCase());
  }

  generateOpaqueToken(byteLength = 32): { rawToken: string; tokenHash: string } {
    const rawToken = randomBytes(byteLength).toString('base64url');
    return {
      rawToken,
      tokenHash: this.hashSha256(rawToken),
    };
  }

  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derived = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
    return `scrypt$${salt}$${derived.toString('hex')}`;
  }

  async verifyPassword(password: string, storedHash: string): Promise<boolean> {
    const parts = storedHash.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt' || !parts[1] || !parts[2]) {
      return false;
    }

    const salt = parts[1];
    const expectedBuffer = Buffer.from(parts[2], 'hex');
    if (expectedBuffer.length !== SCRYPT_KEYLEN) {
      return false;
    }

    const derived = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
    return timingSafeEqual(derived, expectedBuffer);
  }

  /**
   * Executes real scrypt key derivation against a fixed dummy hash so login/recovery
   * requests for non-existent identifiers take indistinguishable CPU time.
   */
  async equalizeDummyPasswordVerify(candidatePassword: string): Promise<void> {
    if (!this.dummyPasswordHashPromise) {
      this.dummyPasswordHashPromise = this.hashPassword('RuvloraConstantTimeDummy#2026');
    }
    const dummyHash = await this.dummyPasswordHashPromise;
    await this.verifyPassword(candidatePassword, dummyHash);
  }

  async issueToken(params: {
    userId: string;
    appScope: AuthAppScope;
    purpose: AuthTokenPurpose;
    ttlMs?: number | undefined;
    singleUse?: boolean | undefined;
    metadataJson?: Record<string, unknown> | undefined;
    now?: Date | undefined;
  }): Promise<{ id: string; rawToken: string; tokenHash: string; expiresAt: Date }> {
    const now = params.now ?? new Date();
    const ttlMs = params.ttlMs ?? getDefaultPurposeTtlMs(params.purpose);
    const expiresAt = new Date(now.getTime() + ttlMs);
    const { rawToken, tokenHash } = this.generateOpaqueToken(32);

    const row = await this.store.insertToken({
      userId: params.userId,
      appScope: params.appScope,
      purpose: params.purpose,
      tokenHash,
      singleUse: params.singleUse ?? true,
      metadataJson: params.metadataJson,
      expiresAt,
    });

    return {
      id: row.id,
      rawToken,
      tokenHash,
      expiresAt: row.expiresAt,
    };
  }

  async consumeSingleUseToken(params: {
    rawToken: string;
    appScope: AuthAppScope;
    purpose: AuthTokenPurpose;
    now?: Date | undefined;
  }): Promise<AuthToken | null> {
    const trimmed = params.rawToken.trim();
    if (trimmed.length < 16) {
      return null;
    }

    const tokenHash = this.hashSha256(trimmed);
    const now = params.now ?? new Date();

    return this.store.consumeUnusedTokenAtomic({
      tokenHash,
      appScope: params.appScope,
      purpose: params.purpose,
      now,
    });
  }

  async assertNotLockedOut(params: {
    scope: AuthAttemptScope;
    ipAddress: string;
    identifier?: string | undefined;
    now?: Date | undefined;
  }): Promise<void> {
    const now = params.now ?? new Date();
    const identifierHash = params.identifier ? this.hashIdentifier(params.identifier) : null;

    const buckets = await this.store.findAttemptsForKeys({
      scope: params.scope,
      ipAddress: params.ipAddress,
      identifierHash,
    });

    let maxLockedUntil: Date | null = null;
    for (const bucket of buckets) {
      if (bucket.lockedUntil && bucket.lockedUntil.getTime() > now.getTime()) {
        if (!maxLockedUntil || bucket.lockedUntil.getTime() > maxLockedUntil.getTime()) {
          maxLockedUntil = bucket.lockedUntil;
        }
      }
    }

    if (maxLockedUntil) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((maxLockedUntil.getTime() - now.getTime()) / 1000),
      );
      throw new HttpException(
        {
          error: {
            code: 'AUTH_RATE_LIMITED',
            message: 'Too many authentication attempts. Please wait before trying again.',
            retryAfterSeconds,
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordFailedAttempt(params: {
    scope: AuthAttemptScope;
    appScope: AuthAppScope;
    ipAddress: string;
    identifier?: string | undefined;
    userId?: string | null | undefined;
    userAgent?: string | null | undefined;
    now?: Date | undefined;
  }): Promise<{ locked: boolean; lockedUntil: Date | null; failedCount: number }> {
    const now = params.now ?? new Date();
    const threshold = getScopeMaxAttempts(params.scope);
    const identifierHash = params.identifier ? this.hashIdentifier(params.identifier) : null;

    const ipBucket = await this.bumpBucket({
      scope: params.scope,
      ipAddress: params.ipAddress,
      identifierHash: null,
      threshold,
      now,
    });

    let idBucket: AuthAttempt | null = null;
    if (identifierHash) {
      idBucket = await this.bumpBucket({
        scope: params.scope,
        ipAddress: params.ipAddress,
        identifierHash,
        threshold,
        now,
      });
    }

    const effectiveFailedCount = Math.max(ipBucket.failedCount, idBucket?.failedCount ?? 0);
    const candidates = [ipBucket.lockedUntil, idBucket?.lockedUntil ?? null].filter(
      (d): d is Date => d !== null && d.getTime() > now.getTime(),
    );
    const lockedUntil =
      candidates.length > 0
        ? candidates.reduce((latest, cur) => (cur.getTime() > latest.getTime() ? cur : latest))
        : null;

    if (lockedUntil) {
      await this.recordAuditEvent({
        userId: params.userId ?? null,
        appScope: params.appScope,
        eventType: 'lockout_triggered',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent ?? null,
        metadataJson: {
          scope: params.scope,
          failedCount: effectiveFailedCount,
          lockedUntil: lockedUntil.toISOString(),
        },
      });
    }

    return {
      locked: lockedUntil !== null,
      lockedUntil,
      failedCount: effectiveFailedCount,
    };
  }

  async clearFailedAttempts(params: {
    scope: AuthAttemptScope;
    ipAddress: string;
    identifier?: string | undefined;
  }): Promise<void> {
    const identifierHash = params.identifier ? this.hashIdentifier(params.identifier) : null;
    await this.store.deleteAttemptBuckets({
      scope: params.scope,
      ipAddress: params.ipAddress,
      identifierHash,
    });
  }

  async recordAuditEvent(input: {
    userId?: string | null | undefined;
    sessionId?: string | null | undefined;
    appScope: AuthAppScope;
    eventType: AuthAuditEventType;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    metadataJson?: Record<string, unknown> | null | undefined;
  }): Promise<void> {
    await this.store.insertAuditLog({
      userId: input.userId ?? null,
      sessionId: input.sessionId ?? null,
      appScope: input.appScope,
      eventType: input.eventType,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      metadataJson: sanitizeAuditMetadata(input.metadataJson),
    });
  }

  private async bumpBucket(params: {
    scope: AuthAttemptScope;
    ipAddress: string;
    identifierHash: string | null;
    threshold: number;
    now: Date;
  }): Promise<AuthAttempt> {
    const existing = await this.store.findAttemptBucket({
      scope: params.scope,
      ipAddress: params.identifierHash === null ? params.ipAddress : null,
      identifierHash: params.identifierHash,
    });

    const windowExpired =
      !existing ||
      (nowMinus(params.now, existing.windowStartedAt) >= RATE_LIMIT_WINDOW_MS &&
        (!existing.lockedUntil || existing.lockedUntil.getTime() <= params.now.getTime()));

    const failedCount = windowExpired ? 1 : existing.failedCount + 1;
    const windowStartedAt = windowExpired ? params.now : existing.windowStartedAt;
    const lockDurationMs = computeLockoutDurationMs(failedCount, params.threshold);
    const lockedUntil = lockDurationMs > 0 ? new Date(params.now.getTime() + lockDurationMs) : null;

    return this.store.upsertAttemptBucket({
      existingId: existing?.id,
      scope: params.scope,
      ipAddress: params.ipAddress,
      identifierHash: params.identifierHash,
      failedCount,
      lockedUntil,
      windowStartedAt,
      now: params.now,
    });
  }
}

function nowMinus(a: Date, b: Date): number {
  return a.getTime() - b.getTime();
}
