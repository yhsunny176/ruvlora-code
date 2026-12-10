import { Controller, Get, UseGuards } from '@nestjs/common';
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
import { AdminAuthController } from '../src/modules/auth/admin-auth.controller';
import { PermissionsService } from '../src/modules/permissions/permissions.service';
import {
  ADMIN_AUTH_REPO_PORT,
  AdminAuthService,
  type AdminAuthRepositoryPort,
} from '../src/modules/auth/admin-auth.service';
import { generateTotpCode } from '../src/modules/auth/totp.util';
import { Roles } from '../src/modules/auth/roles.decorator';
import { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type {
  AdminUser,
  AuthAttempt,
  AuthAuditLog,
  AuthSession,
  AuthToken,
  CustomerProfile,
} from '../src/database/schema';

@Controller('admin/security-probe')
@UseGuards(AuthGuard, RolesGuard)
class AdminSecurityProbeController {
  @Get()
  @Roles('owner', 'manager', 'staff')
  ping() {
    return { ok: true };
  }
}

class UnifiedInMemoryAuthStore
  implements
    AuthDatabasePort,
    CustomerAuthRepositoryPort,
    PasswordRecoveryRepositoryPort,
    AdminAuthRepositoryPort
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
    const found = this.tokens.find(
      (t) =>
        t.tokenHash === params.tokenHash &&
        t.appScope === params.appScope &&
        t.purpose === params.purpose &&
        t.usedAt === null &&
        t.expiresAt.getTime() > params.now.getTime(),
    );
    if (!found) return null;
    found.usedAt = params.now;
    return { ...found };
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
    const found = this.profiles.find((p) => p.id === userId);
    if (!found) return null;
    found.emailVerifiedAt = found.emailVerifiedAt ?? now;
    return { ...found };
  }

  async updateProfileDetails(params: {
    userId: string;
    fullName: string;
    phone: string | null;
    phoneChanged: boolean;
    now: Date;
  }): Promise<CustomerProfile | null> {
    const found = this.profiles.find((p) => p.id === params.userId);
    if (!found) return null;
    found.fullName = params.fullName;
    if (params.phoneChanged) {
      found.phone = params.phone;
      found.phoneVerifiedAt = null;
    }
    found.updatedAt = params.now;
    return { ...found };
  }

  async findCustomerByEmail(email: string): Promise<CustomerProfile | null> {
    return this.findProfileByEmail(email);
  }

  async findAdminByEmail(email: string): Promise<AdminUser | null> {
    return this.admins.find((a) => a.email === email) ?? null;
  }

  async findAdminById(id: string): Promise<AdminUser | null> {
    return this.admins.find((a) => a.id === id) ?? null;
  }

  async createBootstrapOwnerIfMissing(input: {
    email: string;
    passwordHash: string;
    fullName: string;
  }): Promise<AdminUser> {
    const existing = await this.findAdminByEmail(input.email);
    if (existing) return existing;
    const now = new Date();
    const row: AdminUser = {
      id: randomUUID(),
      email: input.email,
      passwordHash: input.passwordHash,
      fullName: input.fullName,
      role: 'owner',
      totpSecretEncrypted: null,
      mfaEnrolledAt: null,
      mfaEnabled: true,
      isActive: true,
      isLocked: false,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
    };
    this.admins.push(row);
    return { ...row };
  }

  async findActiveMfaChallenge(tokenHash: string, now: Date): Promise<AuthToken | null> {
    return (
      this.tokens.find(
        (t) =>
          t.tokenHash === tokenHash &&
          t.appScope === 'admin' &&
          t.purpose === 'mfa_challenge' &&
          t.usedAt === null &&
          t.expiresAt.getTime() > now.getTime(),
      ) ?? null
    );
  }

  async updateMfaChallengeMetadata(
    tokenId: string,
    metadataJson: Record<string, unknown>,
  ): Promise<void> {
    const found = this.tokens.find((t) => t.id === tokenId);
    if (found) found.metadataJson = metadataJson;
  }

  async saveInitialTotpEnrollment(params: {
    adminId: string;
    totpSecretEncrypted: string;
    now: Date;
  }): Promise<AdminUser | null> {
    const admin = this.admins.find((a) => a.id === params.adminId && a.mfaEnrolledAt === null);
    if (!admin) return null;
    admin.totpSecretEncrypted = params.totpSecretEncrypted;
    admin.mfaEnrolledAt = params.now;
    return { ...admin };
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
    appScope: 'web' | 'admin' = 'admin',
  ): Promise<AuthSession | null> {
    return this.sessions.find((s) => s.tokenHash === tokenHash && s.appScope === appScope) ?? null;
  }

  async findSessionById(
    id: string,
    appScope: 'web' | 'admin' = 'admin',
  ): Promise<AuthSession | null> {
    return this.sessions.find((s) => s.id === id && s.appScope === appScope) ?? null;
  }

  async rotateSessionAtomic(params: {
    currentSessionId: string;
    now: Date;
    nextSession: {
      userId: string;
      appScope?: 'web' | 'admin';
      familyId: string;
      tokenHash: string;
      parentTokenHash: string;
      rememberMe: boolean;
      mfaVerified?: boolean;
      ipAddress?: string | null;
      userAgent?: string | null;
      expiresAt: Date;
    };
  }): Promise<AuthSession | null> {
    const current = this.sessions.find(
      (s) =>
        s.id === params.currentSessionId &&
        s.rotatedAt === null &&
        s.revokedAt === null &&
        s.expiresAt.getTime() > params.now.getTime(),
    );
    if (!current) return null;
    current.rotatedAt = params.now;
    return this.createSession({
      userId: params.nextSession.userId,
      appScope: params.nextSession.appScope ?? current.appScope,
      familyId: params.nextSession.familyId,
      parentSessionId: current.id,
      tokenHash: params.nextSession.tokenHash,
      parentTokenHash: params.nextSession.parentTokenHash,
      rememberMe: params.nextSession.rememberMe,
      mfaVerified: params.nextSession.mfaVerified ?? current.mfaVerified,
      ipAddress: params.nextSession.ipAddress ?? null,
      userAgent: params.nextSession.userAgent ?? null,
      expiresAt: params.nextSession.expiresAt,
    });
  }

  async revokeSessionByTokenHash(
    tokenHash: string,
    appScopeOrNow: 'web' | 'admin' | Date,
    maybeNow?: Date,
  ): Promise<AuthSession | null> {
    const scope = appScopeOrNow instanceof Date ? 'admin' : appScopeOrNow;
    const now = appScopeOrNow instanceof Date ? appScopeOrNow : (maybeNow ?? new Date());
    const found = this.sessions.find(
      (s) => s.tokenHash === tokenHash && s.appScope === scope && s.revokedAt === null,
    );
    if (!found) return null;
    found.revokedAt = now;
    return { ...found };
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

  async revokeAllAdminSessions(adminId: string, now: Date): Promise<number> {
    return this.revokeAllUserSessions(adminId, 'admin', now);
  }

  // Optional two-factor and remembered devices are covered in admin-auth.spec.ts.
  async disableMfa(): Promise<AdminUser | null> {
    return null;
  }

  async savePendingTotpSecret(): Promise<boolean> {
    return false;
  }

  async enableMfa(): Promise<AdminUser | null> {
    return null;
  }

  async markSessionMfaVerified(): Promise<void> {}

  async createTrustedDevice(): Promise<void> {}

  async useTrustedDevice(): Promise<boolean> {
    return false;
  }

  async revokeTrustedDevices(): Promise<number> {
    return 0;
  }

  async countActiveTrustedDevices(): Promise<number> {
    return 0;
  }

  async updateCustomerPasswordAndRevokeSessions(params: {
    userId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }> {
    const profile = this.profiles.find((p) => p.id === params.userId);
    if (!profile) return { updated: false, revokedSessionsCount: 0 };
    profile.passwordHash = params.passwordHash;
    const revokedSessionsCount = await this.revokeAllUserSessions(params.userId, 'web', params.now);
    return { updated: true, revokedSessionsCount };
  }

  async updateAdminPasswordAndRevokeSessions(params: {
    adminId: string;
    passwordHash: string;
    now: Date;
  }): Promise<{ updated: boolean; revokedSessionsCount: number }> {
    const admin = this.admins.find((a) => a.id === params.adminId && a.isActive);
    if (!admin) return { updated: false, revokedSessionsCount: 0 };
    admin.passwordHash = params.passwordHash;
    const revokedSessionsCount = await this.revokeAllUserSessions(
      params.adminId,
      'admin',
      params.now,
    );
    return { updated: true, revokedSessionsCount };
  }
}

function getCookie(headers: string[] | undefined, name: string): string | null {
  for (const h of headers ?? []) {
    if (h.startsWith(`${name}=`)) {
      return decodeURIComponent((h.split(';')[0] ?? '').slice(name.length + 1));
    }
  }
  return null;
}

describe('OWASP ASVS Level 2 Auth Security E2E Matrix (Task A5c)', () => {
  let app: NestFastifyApplication;
  let store: UnifiedInMemoryAuthStore;
  let securityService: AuthSecurityService;
  let verifyTurnstileMock: jest.Mock;

  beforeEach(async () => {
    process.env.AUTH_JWT_SECRET =
      'test_jwt_secret_key_with_more_than_32_characters_for_hs256_signing';
    process.env.ADMIN_BOOTSTRAP_EMAIL = 'owner@ruvlora.com';
    process.env.ADMIN_BOOTSTRAP_PASSWORD = 'OwnerBootstrap#2026!';
    process.env.STOREFRONT_URL = 'http://localhost:3000';
    process.env.ADMIN_URL = 'http://localhost:3001';

    store = new UnifiedInMemoryAuthStore();
    verifyTurnstileMock = jest.fn().mockResolvedValue(true);

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [
        CustomerAuthController,
        CustomerPasswordRecoveryController,
        AdminPasswordRecoveryController,
        AdminAuthController,
        AdminSecurityProbeController,
      ],
      providers: [
        AuthService,
        AuthSecurityService,
        CustomerAuthService,
        PasswordRecoveryService,
        AdminAuthService,
        AuthGuard,
        RolesGuard,
        { provide: AUTH_DB_PORT, useValue: store },
        { provide: CUSTOMER_AUTH_REPO_PORT, useValue: store },
        { provide: PASSWORD_RECOVERY_REPO_PORT, useValue: store },
        { provide: ADMIN_AUTH_REPO_PORT, useValue: store },
        {
          provide: AuthMailerService,
          useValue: {
            sendEmailVerification: jest
              .fn()
              .mockResolvedValue({ delivered: true, provider: 'resend' }),
            sendPasswordReset: jest.fn().mockResolvedValue({ delivered: true, provider: 'resend' }),
          },
        },
        {
          provide: AntiFraudService,
          useValue: { verifyTurnstileToken: verifyTurnstileMock },
        },
        {
          provide: PermissionsService,
          useValue: { forAdmin: jest.fn().mockResolvedValue(['orders.view']) },
        },
        { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
      ],
    }).compile();

    securityService = moduleRef.get(AuthSecurityService);
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    delete process.env.ADMIN_BOOTSTRAP_EMAIL;
    delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
    await app.close();
  });

  it('fails closed on Turnstile rejection across customer and admin auth endpoints', async () => {
    verifyTurnstileMock.mockResolvedValue(false);
    const server = app.getHttpServer();

    const customerLogin = await request(server).post('/auth/login').send({
      identifier: 'shopper@ruvlora.com',
      password: 'Password123',
      rememberMe: false,
      turnstileToken: 'invalid-bot-token-12345',
    });
    expect(customerLogin.status).toBe(403);
    expect(customerLogin.body.code).toBe('TURNSTILE_FAILED');

    const adminLogin = await request(server).post('/admin/auth/login').send({
      email: 'owner@ruvlora.com',
      password: 'OwnerBootstrap#2026!',
      rememberMe: false,
      turnstileToken: 'invalid-bot-token-12345',
    });
    expect(adminLogin.status).toBe(403);
    expect(adminLogin.body.code).toBe('TURNSTILE_FAILED');

    const forgotRes = await request(server).post('/auth/forgot-password').send({
      email: 'shopper@ruvlora.com',
      turnstileToken: 'invalid-bot-token-12345',
    });
    expect(forgotRes.status).toBe(403);
    expect(forgotRes.body.code).toBe('TURNSTILE_FAILED');
  });

  it('enforces dual-key brute-force lockout across rotating IPs attacking the same identifier', async () => {
    const server = app.getHttpServer();
    await store.createCustomerProfile({
      email: 'target@ruvlora.com',
      phone: null,
      passwordHash: await securityService.hashPassword('TargetPass2026'),
      fullName: 'Target Shopper',
    });

    for (let i = 1; i <= 5; i += 1) {
      const fail = await request(server)
        .post('/auth/login')
        .set('x-forwarded-for', `198.51.100.${i}`)
        .send({
          identifier: 'target@ruvlora.com',
          password: 'WrongPassword99',
          rememberMe: false,
          turnstileToken: 'valid-turnstile-token-12345',
        });
      expect(fail.status).toBe(401);
    }

    // 6th attempt from a brand-new IP is STILL locked out because identifier bucket tripped!
    const rotatedIpAttempt = await request(server)
      .post('/auth/login')
      .set('x-forwarded-for', '203.0.113.200')
      .send({
        identifier: 'target@ruvlora.com',
        password: 'TargetPass2026',
        rememberMe: false,
        turnstileToken: 'valid-turnstile-token-12345',
      });
    expect(rotatedIpAttempt.status).toBe(429);
    expect(rotatedIpAttempt.body.code).toBe('AUTH_RATE_LIMITED');
  });

  it('enforces strict cross-app cookie isolation, Remember Me ceilings, CSRF origin guard, and Cache-Control: no-store', async () => {
    const server = app.getHttpServer();
    await store.createCustomerProfile({
      email: 'customer@ruvlora.com',
      phone: '+8801711112222',
      passwordHash: await securityService.hashPassword('CustomerPass2026'),
      fullName: 'Customer One',
    });

    // Customer login with Remember Me = false (session cookie omits Max-Age)
    const webSessionLogin = await request(server).post('/auth/login').send({
      identifier: 'customer@ruvlora.com',
      password: 'CustomerPass2026',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(webSessionLogin.status).toBe(200);
    expect(webSessionLogin.headers['cache-control']).toBe('no-store');
    const webSessionCookies = webSessionLogin.headers['set-cookie'] as unknown as string[];
    expect(webSessionCookies.every((c) => !c.includes('Max-Age='))).toBe(true);
    const webAccess = getCookie(webSessionCookies, 'ruvlora_web_at')!;

    // Admin login + TOTP MFA with Remember Me = true (capped strictly at 7d = 604800s)
    const adminStep1 = await request(server).post('/admin/auth/login').send({
      email: 'owner@ruvlora.com',
      password: 'OwnerBootstrap#2026!',
      rememberMe: true,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    const mfaChallenge = getCookie(
      adminStep1.headers['set-cookie'] as unknown as string[],
      'ruvlora_admin_mfa',
    )!;
    const enrolled = await request(server)
      .post('/admin/auth/mfa/enroll')
      .set('Cookie', `ruvlora_admin_mfa=${mfaChallenge}`)
      .send({});
    const adminStep2 = await request(server)
      .post('/admin/auth/mfa/verify')
      .set('Cookie', `ruvlora_admin_mfa=${mfaChallenge}`)
      .send({ code: generateTotpCode(enrolled.body.secret as string) });

    expect(adminStep2.status).toBe(200);
    expect(adminStep2.headers['cache-control']).toBe('no-store');
    const adminCookies = adminStep2.headers['set-cookie'] as unknown as string[];
    expect(adminCookies.some((c) => c.includes('Max-Age=604800'))).toBe(true);
    const adminAccess = getCookie(adminCookies, 'ruvlora_admin_at')!;
    const adminRefresh = getCookie(adminCookies, 'ruvlora_admin_rt')!;

    // Cross-app isolation: web cookie fails on /admin/* AND admin cookie fails on /auth/me!
    const webOnAdmin = await request(server)
      .get('/admin/security-probe')
      .set('Cookie', `ruvlora_web_at=${webAccess}`);
    expect(webOnAdmin.status).toBe(401);

    const adminOnWeb = await request(server)
      .get('/auth/me')
      .set('Cookie', `ruvlora_admin_at=${adminAccess}`);
    expect(adminOnWeb.status).toBe(401);

    // CSRF protection rejects cross-origin & missing-origin refresh/logout
    const evilAdminRefresh = await request(server)
      .post('/admin/auth/refresh')
      .set('Origin', 'https://attacker.example')
      .set('Cookie', `ruvlora_admin_rt=${adminRefresh}`);
    expect(evilAdminRefresh.status).toBe(403);

    const noOriginLogout = await request(server)
      .post('/admin/auth/logout')
      .set('Cookie', `ruvlora_admin_rt=${adminRefresh}`);
    expect(noOriginLogout.status).toBe(403);
  });
});
