import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { ConfigModule } from '@nestjs/config';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { GlobalHttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuthGuard } from '../src/modules/auth/auth.guard';
import { RolesGuard } from '../src/modules/auth/roles.guard';
import { AuthService } from '../src/modules/auth/auth.service';
import {
  AUTH_DB_PORT,
  AuthSecurityService,
  type AuthDatabasePort,
} from '../src/modules/auth/auth-security.service';
import { AuthMailerService } from '../src/modules/auth/auth-mailer.service';
import { CustomerAuthController } from '../src/modules/auth/customer-auth.controller';
import {
  CUSTOMER_AUTH_REPO_PORT,
  CustomerAuthService,
  type CustomerAuthRepositoryPort,
} from '../src/modules/auth/customer-auth.service';
import {
  AdminPasswordRecoveryController,
  CustomerPasswordRecoveryController,
} from '../src/modules/auth/password-recovery.controller';
import {
  PASSWORD_RECOVERY_REPO_PORT,
  PasswordRecoveryService,
  type PasswordRecoveryRepositoryPort,
} from '../src/modules/auth/password-recovery.service';
import { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type {
  AdminUser,
  AuthAttempt,
  AuthAuditLog,
  AuthSession,
  AuthToken,
  CustomerProfile,
} from '../src/database/schema';

class InMemoryRecoveryStore
  implements AuthDatabasePort, CustomerAuthRepositoryPort, PasswordRecoveryRepositoryPort
{
  profiles: CustomerProfile[] = [];
  admins: AdminUser[] = [];
  sessions: AuthSession[] = [];
  tokens: AuthToken[] = [];
  attempts: AuthAttempt[] = [];
  auditLogs: AuthAuditLog[] = [];

  async insertToken(input: {
    userId: string;
    appScope: 'web' | 'admin';
    purpose: 'email_verify' | 'password_reset' | 'mfa_challenge';
    tokenHash: string;
    singleUse: boolean;
    metadataJson?: Record<string, unknown>;
    expiresAt: Date;
  }): Promise<AuthToken> {
    const row: AuthToken = {
      id: randomUUID(),
      userId: input.userId,
      appScope: input.appScope,
      purpose: input.purpose,
      tokenHash: input.tokenHash,
      singleUse: input.singleUse,
      metadataJson: input.metadataJson ?? null,
      expiresAt: input.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    };
    this.tokens.push(row);
    return row;
  }

  async consumeUnusedTokenAtomic(params: {
    tokenHash: string;
    appScope: 'web' | 'admin';
    purpose: 'email_verify' | 'password_reset' | 'mfa_challenge';
    now: Date;
  }): Promise<AuthToken | null> {
    const row = this.tokens.find(
      (t) =>
        t.tokenHash === params.tokenHash &&
        t.appScope === params.appScope &&
        t.purpose === params.purpose &&
        t.usedAt === null &&
        t.expiresAt.getTime() > params.now.getTime(),
    );
    if (!row) return null;
    row.usedAt = params.now;
    return { ...row };
  }

  async findAttemptsForKeys(params: {
    scope: AuthAttempt['scope'];
    ipAddress: string;
    identifierHash: string | null;
  }): Promise<AuthAttempt[]> {
    return this.attempts.filter(
      (a) =>
        a.scope === params.scope &&
        ((a.identifierHash === null && a.ipAddress === params.ipAddress) ||
          (params.identifierHash !== null && a.identifierHash === params.identifierHash)),
    );
  }

  async findAttemptBucket(params: {
    scope: AuthAttempt['scope'];
    ipAddress: string | null;
    identifierHash: string | null;
  }): Promise<AuthAttempt | null> {
    if (params.identifierHash !== null) {
      return (
        this.attempts.find(
          (a) => a.scope === params.scope && a.identifierHash === params.identifierHash,
        ) ?? null
      );
    }
    return (
      this.attempts.find(
        (a) =>
          a.scope === params.scope && a.identifierHash === null && a.ipAddress === params.ipAddress,
      ) ?? null
    );
  }

  async upsertAttemptBucket(params: {
    existingId?: string;
    scope: AuthAttempt['scope'];
    ipAddress: string;
    identifierHash: string | null;
    failedCount: number;
    lockedUntil: Date | null;
    windowStartedAt: Date;
    now: Date;
  }): Promise<AuthAttempt> {
    if (params.existingId) {
      const found = this.attempts.find((a) => a.id === params.existingId);
      if (found) {
        found.ipAddress = params.ipAddress;
        found.failedCount = params.failedCount;
        found.lockedUntil = params.lockedUntil;
        found.windowStartedAt = params.windowStartedAt;
        found.updatedAt = params.now;
        return { ...found };
      }
    }
    const created: AuthAttempt = {
      id: randomUUID(),
      scope: params.scope,
      identifierHash: params.identifierHash,
      ipAddress: params.ipAddress,
      failedCount: params.failedCount,
      lockedUntil: params.lockedUntil,
      windowStartedAt: params.windowStartedAt,
      updatedAt: params.now,
    };
    this.attempts.push(created);
    return { ...created };
  }

  async deleteAttemptBuckets(params: {
    scope: AuthAttempt['scope'];
    ipAddress: string;
    identifierHash: string | null;
  }): Promise<void> {
    this.attempts = this.attempts.filter(
      (a) =>
        !(
          a.scope === params.scope &&
          ((a.identifierHash === null && a.ipAddress === params.ipAddress) ||
            (params.identifierHash !== null && a.identifierHash === params.identifierHash))
        ),
    );
  }

  async insertAuditLog(input: {
    userId?: string | null;
    sessionId?: string | null;
    appScope: 'web' | 'admin';
    eventType: AuthAuditLog['eventType'];
    ipAddress?: string | null;
    userAgent?: string | null;
    metadataJson?: Record<string, unknown> | null;
  }): Promise<void> {
    this.auditLogs.push({
      id: randomUUID(),
      userId: input.userId ?? null,
      sessionId: input.sessionId ?? null,
      appScope: input.appScope,
      eventType: input.eventType,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      metadataJson: input.metadataJson ?? null,
      createdAt: new Date(),
    });
  }

  async findProfileByEmail(email: string): Promise<CustomerProfile | null> {
    return this.profiles.find((p) => p.email === email) ?? null;
  }

  async findProfileByPhone(phone: string): Promise<CustomerProfile | null> {
    return this.profiles.find((p) => p.phone === phone) ?? null;
  }

  async findProfileById(id: string): Promise<CustomerProfile | null> {
    return this.profiles.find((p) => p.id === id) ?? null;
  }

  async createCustomerProfile(input: {
    email: string;
    phone: string | null;
    passwordHash: string;
    fullName: string;
  }): Promise<CustomerProfile> {
    const now = new Date();
    const row: CustomerProfile = {
      id: randomUUID(),
      authUserId: randomUUID(),
      customerId: null,
      email: input.email,
      phone: input.phone,
      passwordHash: input.passwordHash,
      fullName: input.fullName,
      emailVerifiedAt: now,
      phoneVerifiedAt: null,
      isLocked: false,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    };
    this.profiles.push(row);
    return { ...row };
  }

  async markEmailVerified(userId: string, now: Date): Promise<CustomerProfile | null> {
    const profile = this.profiles.find((p) => p.id === userId);
    if (!profile) return null;
    profile.emailVerifiedAt = profile.emailVerifiedAt ?? now;
    return { ...profile };
  }

  async updateProfileDetails(params: {
    userId: string;
    fullName: string;
    phone: string | null;
    phoneChanged: boolean;
    now: Date;
  }): Promise<CustomerProfile | null> {
    const profile = this.profiles.find((p) => p.id === params.userId);
    if (!profile) return null;
    profile.fullName = params.fullName;
    if (params.phoneChanged) {
      profile.phone = params.phone;
      profile.phoneVerifiedAt = null;
    }
    profile.updatedAt = params.now;
    return { ...profile };
  }

  async createSession(input: {
    userId: string;
    appScope: 'web' | 'admin';
    familyId: string;
    parentSessionId?: string | null;
    tokenHash: string;
    parentTokenHash?: string | null;
    rememberMe: boolean;
    mfaVerified: boolean;
    ipAddress?: string | null;
    userAgent?: string | null;
    expiresAt: Date;
  }): Promise<AuthSession> {
    const row: AuthSession = {
      id: randomUUID(),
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
      rotatedAt: null,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.sessions.push(row);
    return { ...row };
  }

  async findSessionByTokenHash(
    tokenHash: string,
    appScope: 'web' | 'admin',
  ): Promise<AuthSession | null> {
    return this.sessions.find((s) => s.tokenHash === tokenHash && s.appScope === appScope) ?? null;
  }

  async findSessionById(id: string, appScope: 'web' | 'admin'): Promise<AuthSession | null> {
    return this.sessions.find((s) => s.id === id && s.appScope === appScope) ?? null;
  }

  async rotateSessionAtomic(): Promise<AuthSession | null> {
    return null;
  }

  async revokeSessionByTokenHash(
    tokenHash: string,
    appScope: 'web' | 'admin',
    now: Date,
  ): Promise<AuthSession | null> {
    const target = this.sessions.find(
      (s) => s.tokenHash === tokenHash && s.appScope === appScope && s.revokedAt === null,
    );
    if (!target) return null;
    target.revokedAt = now;
    return { ...target };
  }

  async revokeSessionFamily(familyId: string, now: Date): Promise<number> {
    let count = 0;
    for (const s of this.sessions) {
      if (s.familyId === familyId && s.revokedAt === null) {
        s.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async revokeAllUserSessions(
    userId: string,
    appScope: 'web' | 'admin',
    now: Date,
  ): Promise<number> {
    let count = 0;
    for (const s of this.sessions) {
      if (s.userId === userId && s.appScope === appScope && s.revokedAt === null) {
        s.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async findCustomerByEmail(email: string): Promise<CustomerProfile | null> {
    return this.profiles.find((p) => p.email === email) ?? null;
  }

  async findAdminByEmail(email: string): Promise<AdminUser | null> {
    return this.admins.find((a) => a.email === email) ?? null;
  }

  async updateCustomerPasswordAndRevokeSessions(params: {
    userId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }> {
    const profile = this.profiles.find((p) => p.id === params.userId);
    if (!profile) {
      return { updated: false, revokedSessionsCount: 0 };
    }
    profile.passwordHash = params.passwordHash;
    profile.emailVerifiedAt = profile.emailVerifiedAt ?? params.now;
    profile.updatedAt = params.now;
    const revokedSessionsCount = await this.revokeAllUserSessions(params.userId, 'web', params.now);
    return { updated: true, revokedSessionsCount };
  }

  async updateAdminPasswordAndRevokeSessions(params: {
    adminId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }> {
    const admin = this.admins.find((a) => a.id === params.adminId && a.isActive);
    if (!admin) {
      return { updated: false, revokedSessionsCount: 0 };
    }
    admin.passwordHash = params.passwordHash;
    admin.updatedAt = params.now;
    const revokedSessionsCount = await this.revokeAllUserSessions(
      params.adminId,
      'admin',
      params.now,
    );
    return { updated: true, revokedSessionsCount };
  }
}

function extractCookieValue(setCookies: string[], name: string): string | null {
  for (const header of setCookies) {
    if (header.startsWith(`${name}=`)) {
      const firstPart = header.split(';')[0] ?? '';
      return decodeURIComponent(firstPart.slice(name.length + 1));
    }
  }
  return null;
}

describe('Password Recovery API — Storefront & Admin (Task A4d)', () => {
  let app: NestFastifyApplication;
  let store: InMemoryRecoveryStore;
  let securityService: AuthSecurityService;
  let sentResetMails: Array<{ to: string; resetUrl: string; appScope: 'web' | 'admin' }> = [];

  beforeEach(async () => {
    process.env.AUTH_JWT_SECRET =
      'test_jwt_secret_key_with_more_than_32_characters_for_hs256_signing';
    process.env.STOREFRONT_URL = 'http://localhost:3000';
    process.env.ADMIN_URL = 'http://localhost:3001';

    store = new InMemoryRecoveryStore();
    sentResetMails = [];

    const mailerMock = {
      sendEmailVerification: jest.fn(),
      sendPasswordReset: jest.fn(
        async (params: { to: string; resetUrl: string; appScope: 'web' | 'admin' }) => {
          sentResetMails.push(params);
          return { delivered: true, provider: 'brevo' as const };
        },
      ),
    };

    const antiFraudMock = {
      verifyTurnstileToken: jest.fn().mockResolvedValue(true),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [
        CustomerAuthController,
        CustomerPasswordRecoveryController,
        AdminPasswordRecoveryController,
      ],
      providers: [
        AuthService,
        AuthSecurityService,
        CustomerAuthService,
        PasswordRecoveryService,
        AuthGuard,
        RolesGuard,
        { provide: AUTH_DB_PORT, useValue: store },
        { provide: CUSTOMER_AUTH_REPO_PORT, useValue: store },
        { provide: PASSWORD_RECOVERY_REPO_PORT, useValue: store },
        { provide: AuthMailerService, useValue: mailerMock },
        { provide: AntiFraudService, useValue: antiFraudMock },
        { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
      ],
    }).compile();

    securityService = moduleRef.get(AuthSecurityService);
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('storefront says when no account or a locked account matches the email (owner decision 2026-12-10)', async () => {
    const server = app.getHttpServer();
    const passwordHash = await securityService.hashPassword('OldPass123');
    await store.createCustomerProfile({
      email: 'samira@ruvlora.com',
      phone: '+8801812345678',
      passwordHash,
      fullName: 'Samira Hossain',
    });
    await store.createCustomerProfile({
      email: 'locked@ruvlora.com',
      phone: '+8801912345678',
      passwordHash,
      fullName: 'Locked Customer',
    });
    store.profiles.find((p) => p.email === 'locked@ruvlora.com')!.isLocked = true;
    const forgot = (email: string) =>
      request(server)
        .post('/auth/forgot-password')
        .send({ email, turnstileToken: 'valid-turnstile-token-12345' });

    const unknownRes = await forgot('nonexistent@ruvlora.com');
    expect(unknownRes.status).toBe(404);
    expect(unknownRes.body.code).toBe('ACCOUNT_NOT_FOUND');
    expect(unknownRes.body.message).toMatch(/no account/i);

    const lockedRes = await forgot('locked@ruvlora.com');
    expect(lockedRes.status).toBe(403);
    expect(lockedRes.body.code).toBe('ACCOUNT_LOCKED');

    const knownRes = await forgot('Samira@Ruvlora.com');
    expect(knownRes.status).toBe(200);
    expect(knownRes.headers['cache-control']).toBe('no-store');
    expect(sentResetMails).toHaveLength(1);
    expect(sentResetMails[0]?.to).toBe('samira@ruvlora.com');
  });

  it('admin forgot-password stays uniform for unknown emails', async () => {
    const res = await request(app.getHttpServer())
      .post('/admin/auth/forgot-password')
      .send({ email: 'nobody@ruvlora.com', turnstileToken: 'valid-turnstile-token-12345' });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/if an account exists/i);
    expect(sentResetMails).toHaveLength(0);
  });

  it('resets customer password, revokes all active sessions across devices, and rejects token replay or expired tokens', async () => {
    const server = app.getHttpServer();
    const oldHash = await securityService.hashPassword('OldPass123');
    await store.createCustomerProfile({
      email: 'rafiq@ruvlora.com',
      phone: '+8801912345678',
      passwordHash: oldHash,
      fullName: 'Rafiq Islam',
    });

    // Establish two active customer device sessions
    const loginDeviceA = await request(server).post('/auth/login').send({
      identifier: 'rafiq@ruvlora.com',
      password: 'OldPass123',
      rememberMe: true,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    const loginDeviceB = await request(server).post('/auth/login').send({
      identifier: '+8801912345678',
      password: 'OldPass123',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });

    const accessA = extractCookieValue(
      loginDeviceA.headers['set-cookie'] as unknown as string[],
      'ruvlora_web_at',
    )!;
    const accessB = extractCookieValue(
      loginDeviceB.headers['set-cookie'] as unknown as string[],
      'ruvlora_web_at',
    )!;

    // Request password reset
    await request(server).post('/auth/forgot-password').send({
      email: 'rafiq@ruvlora.com',
      turnstileToken: 'valid-turnstile-token-12345',
    });
    const resetUrl = new URL(sentResetMails[0]!.resetUrl);
    const rawResetToken = resetUrl.searchParams.get('token')!;

    // Cross-scope isolation: web reset token cannot be used on /admin/auth/reset-password
    const crossScopeAttempt = await request(server).post('/admin/auth/reset-password').send({
      token: rawResetToken,
      password: 'NewStrongAdmin#2026',
      confirmPassword: 'NewStrongAdmin#2026',
    });
    expect(crossScopeAttempt.status).toBe(400);

    // Complete customer password reset
    const resetRes = await request(server).post('/auth/reset-password').send({
      token: rawResetToken,
      password: 'NewCustomerPass99',
      confirmPassword: 'NewCustomerPass99',
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.headers['cache-control']).toBe('no-store');
    expect(store.auditLogs.some((l) => l.eventType === 'password_reset_completed')).toBe(true);

    // Both existing device sessions are immediately revoked!
    const meA = await request(server).get('/auth/me').set('Cookie', `ruvlora_web_at=${accessA}`);
    const meB = await request(server).get('/auth/me').set('Cookie', `ruvlora_web_at=${accessB}`);
    expect(meA.status).toBe(401);
    expect(meB.status).toBe(401);

    // Replaying the consumed reset token fails with 400
    const replayReset = await request(server).post('/auth/reset-password').send({
      token: rawResetToken,
      password: 'AnotherPass99',
      confirmPassword: 'AnotherPass99',
    });
    expect(replayReset.status).toBe(400);

    // Expired token is rejected
    const expiredIssued = await securityService.issueToken({
      userId: store.profiles[0]!.id,
      appScope: 'web',
      purpose: 'password_reset',
      ttlMs: -1000,
    });
    const expiredRes = await request(server).post('/auth/reset-password').send({
      token: expiredIssued.rawToken,
      password: 'AnotherPass99',
      confirmPassword: 'AnotherPass99',
    });
    expect(expiredRes.status).toBe(400);

    // Old password fails; new password succeeds
    const oldPassLogin = await request(server).post('/auth/login').send({
      identifier: 'rafiq@ruvlora.com',
      password: 'OldPass123',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(oldPassLogin.status).toBe(401);

    const newPassLogin = await request(server).post('/auth/login').send({
      identifier: 'rafiq@ruvlora.com',
      password: 'NewCustomerPass99',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(newPassLogin.status).toBe(200);
  });

  it('enforces 12+ character complex password policy and revokes admin sessions on /admin/auth/reset-password', async () => {
    const server = app.getHttpServer();
    const now = new Date();
    const adminId = randomUUID();
    store.admins.push({
      id: adminId,
      email: 'owner@ruvlora.com',
      passwordHash: await securityService.hashPassword('OldAdminPass#2026'),
      fullName: 'Ruvlora Owner',
      role: 'owner',
      totpSecretEncrypted: null,
      mfaEnrolledAt: null,
      isActive: true,
      isLocked: false,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    });

    // Active admin session
    await store.createSession({
      userId: adminId,
      appScope: 'admin',
      familyId: randomUUID(),
      tokenHash: securityService.hashSha256('admin-active-rt'),
      rememberMe: false,
      mfaVerified: true,
      expiresAt: new Date(now.getTime() + 3600_000),
    });

    const forgotRes = await request(server).post('/admin/auth/forgot-password').send({
      email: 'owner@ruvlora.com',
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.headers['cache-control']).toBe('no-store');

    const adminResetUrl = new URL(sentResetMails[0]!.resetUrl);
    const rawAdminToken = adminResetUrl.searchParams.get('token')!;

    // Weak 8-char password rejected on Admin reset (requires 12+ upper/lower/digit/symbol)
    const weakAdminReset = await request(server).post('/admin/auth/reset-password').send({
      token: rawAdminToken,
      password: 'Short1!a',
      confirmPassword: 'Short1!a',
    });
    expect(weakAdminReset.status).toBe(400);

    // Valid 12+ char strong admin password succeeds and revokes admin sessions
    const strongAdminReset = await request(server).post('/admin/auth/reset-password').send({
      token: rawAdminToken,
      password: 'MaisonDesk#2026!',
      confirmPassword: 'MaisonDesk#2026!',
    });
    expect(strongAdminReset.status).toBe(200);
    expect(strongAdminReset.headers['cache-control']).toBe('no-store');
    expect(store.sessions[0]?.revokedAt).not.toBeNull();
    expect(
      await securityService.verifyPassword('MaisonDesk#2026!', store.admins[0]!.passwordHash),
    ).toBe(true);
  });
});
