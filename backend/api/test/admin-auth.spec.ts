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
  AdminTrustedDevice,
  AdminUser,
  AuthAttempt,
  AuthAuditLog,
  AuthSession,
  AuthToken,
} from '../src/database/schema';

@Controller('admin/orders-probe')
@UseGuards(AuthGuard, RolesGuard)
class AdminOrdersProbeController {
  @Get()
  @Roles('owner', 'manager', 'staff')
  list() {
    return { orders: ['RL-20261127-0001'] };
  }
}

class InMemoryAdminAuthStore implements AuthDatabasePort, AdminAuthRepositoryPort {
  admins: AdminUser[] = [];
  trustedDevices: AdminTrustedDevice[] = [];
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
    const created: AdminUser = {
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
    this.admins.push(created);
    return { ...created };
  }

  async findActiveMfaChallenge(tokenHash: string, now: Date): Promise<AuthToken | null> {
    const found = this.tokens.find(
      (t) =>
        t.tokenHash === tokenHash &&
        t.appScope === 'admin' &&
        t.purpose === 'mfa_challenge' &&
        t.usedAt === null &&
        t.expiresAt.getTime() > now.getTime(),
    );
    return found ? { ...found } : null;
  }

  async updateMfaChallengeMetadata(
    tokenId: string,
    metadataJson: Record<string, unknown>,
  ): Promise<void> {
    const found = this.tokens.find((t) => t.id === tokenId);
    if (found) {
      found.metadataJson = metadataJson;
    }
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
    admin.updatedAt = params.now;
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

  async findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null> {
    const found = this.sessions.find((s) => s.tokenHash === tokenHash && s.appScope === 'admin');
    return found ? { ...found } : null;
  }

  async findSessionById(id: string): Promise<AuthSession | null> {
    const found = this.sessions.find((s) => s.id === id && s.appScope === 'admin');
    return found ? { ...found } : null;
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
      ipAddress?: string | null;
      userAgent?: string | null;
      expiresAt: Date;
    };
  }): Promise<AuthSession | null> {
    const current = this.sessions.find(
      (s) =>
        s.id === params.currentSessionId &&
        s.appScope === 'admin' &&
        s.rotatedAt === null &&
        s.revokedAt === null &&
        s.expiresAt.getTime() > params.now.getTime(),
    );
    if (!current) return null;
    current.rotatedAt = params.now;
    return this.createSession({
      userId: params.nextSession.userId,
      appScope: 'admin',
      familyId: params.nextSession.familyId,
      parentSessionId: current.id,
      tokenHash: params.nextSession.tokenHash,
      parentTokenHash: params.nextSession.parentTokenHash,
      rememberMe: params.nextSession.rememberMe,
      mfaVerified: params.nextSession.mfaVerified,
      ipAddress: params.nextSession.ipAddress ?? null,
      userAgent: params.nextSession.userAgent ?? null,
      expiresAt: params.nextSession.expiresAt,
    });
  }

  async revokeSessionByTokenHash(tokenHash: string, now: Date): Promise<AuthSession | null> {
    const found = this.sessions.find(
      (s) => s.tokenHash === tokenHash && s.appScope === 'admin' && s.revokedAt === null,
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

  async disableMfa(adminId: string, now: Date): Promise<AdminUser | null> {
    const admin = this.admins.find((a) => a.id === adminId);
    if (!admin) return null;
    admin.mfaEnabled = false;
    admin.totpSecretEncrypted = null;
    admin.mfaEnrolledAt = null;
    admin.updatedAt = now;
    return { ...admin };
  }

  async savePendingTotpSecret(params: {
    adminId: string;
    totpSecretEncrypted: string;
    now: Date;
  }): Promise<boolean> {
    const admin = this.admins.find((a) => a.id === params.adminId && !a.mfaEnabled);
    if (!admin) return false;
    admin.totpSecretEncrypted = params.totpSecretEncrypted;
    admin.updatedAt = params.now;
    return true;
  }

  async enableMfa(adminId: string, now: Date): Promise<AdminUser | null> {
    const admin = this.admins.find(
      (a) => a.id === adminId && !a.mfaEnabled && a.totpSecretEncrypted !== null,
    );
    if (!admin) return null;
    admin.mfaEnabled = true;
    admin.mfaEnrolledAt = now;
    admin.updatedAt = now;
    return { ...admin };
  }

  async markSessionMfaVerified(sessionId: string): Promise<void> {
    const found = this.sessions.find((s) => s.id === sessionId);
    if (found) found.mfaVerified = true;
  }

  async createTrustedDevice(input: {
    adminId: string;
    tokenHash: string;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
    expiresAt: Date;
  }): Promise<void> {
    this.trustedDevices.push({
      id: randomUUID(),
      adminId: input.adminId,
      tokenHash: input.tokenHash,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      expiresAt: input.expiresAt,
      lastUsedAt: null,
      revokedAt: null,
      createdAt: new Date(),
    });
  }

  async useTrustedDevice(params: {
    adminId: string;
    tokenHash: string;
    now: Date;
  }): Promise<boolean> {
    const found = this.trustedDevices.find(
      (d) =>
        d.adminId === params.adminId &&
        d.tokenHash === params.tokenHash &&
        d.revokedAt === null &&
        d.expiresAt.getTime() > params.now.getTime(),
    );
    if (!found) return false;
    found.lastUsedAt = params.now;
    return true;
  }

  async revokeTrustedDevices(adminId: string, now: Date): Promise<number> {
    let count = 0;
    for (const d of this.trustedDevices) {
      if (d.adminId === adminId && d.revokedAt === null) {
        d.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async countActiveTrustedDevices(adminId: string, now: Date): Promise<number> {
    return this.trustedDevices.filter(
      (d) => d.adminId === adminId && d.revokedAt === null && d.expiresAt.getTime() > now.getTime(),
    ).length;
  }

  async revokeAllAdminSessions(adminId: string, now: Date): Promise<number> {
    let count = 0;
    for (const s of this.sessions) {
      if (s.userId === adminId && s.appScope === 'admin' && s.revokedAt === null) {
        s.revokedAt = now;
        count += 1;
      }
    }
    return count;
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

describe('AdminAuthController, TOTP MFA & aal2 Enforcement (Task A4e)', () => {
  let app: NestFastifyApplication;
  let store: InMemoryAdminAuthStore;
  let authService: AuthService;

  beforeEach(async () => {
    process.env.AUTH_JWT_SECRET =
      'test_jwt_secret_key_with_more_than_32_characters_for_hs256_signing';
    process.env.ADMIN_BOOTSTRAP_EMAIL = 'owner@ruvlora.com';
    process.env.ADMIN_BOOTSTRAP_PASSWORD = 'OwnerBootstrap#2026!';
    process.env.ADMIN_URL = 'http://localhost:3001';

    store = new InMemoryAdminAuthStore();

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [AdminAuthController, AdminOrdersProbeController],
      providers: [
        AuthService,
        AuthSecurityService,
        AdminAuthService,
        AuthGuard,
        RolesGuard,
        { provide: AUTH_DB_PORT, useValue: store },
        { provide: ADMIN_AUTH_REPO_PORT, useValue: store },
        {
          provide: AuthMailerService,
          useValue: { sendEmailVerification: jest.fn(), sendPasswordReset: jest.fn() },
        },
        {
          provide: AntiFraudService,
          useValue: { verifyTurnstileToken: jest.fn().mockResolvedValue(true) },
        },
        {
          provide: PermissionsService,
          useValue: { forAdmin: jest.fn().mockResolvedValue(['orders.view']) },
        },
        { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    delete process.env.ADMIN_BOOTSTRAP_EMAIL;
    delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
    await app.close();
  });

  it('completes Owner bootstrap -> password login -> TOTP QR enrollment -> 6-digit MFA verify -> aal2 admin access -> 7d Remember Me refresh -> logout', async () => {
    const server = app.getHttpServer();

    // 1. Step 1 login provisions bootstrap owner & returns pending MFA challenge (NO aal2 cookie yet!)
    const loginRes = await request(server).post('/admin/auth/login').send({
      email: 'owner@ruvlora.com',
      password: 'OwnerBootstrap#2026!',
      rememberMe: true,
      turnstileToken: 'valid-turnstile-token-12345',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.mfaRequired).toBe(true);
    expect(loginRes.body.enrollmentRequired).toBe(true);

    const loginCookies = loginRes.headers['set-cookie'] as unknown as string[];
    expect(extractCookieValue(loginCookies, 'ruvlora_admin_at')).toBeNull();
    const challengeCookie = extractCookieValue(loginCookies, 'ruvlora_admin_mfa')!;
    expect(challengeCookie).toBeTruthy();

    // Unverified MFA (aal1) token CANNOT access /admin/* protected endpoints!
    const forgedAal1AdminToken = await authService.signAccessToken({
      sub: store.admins[0]!.id,
      appScope: 'admin',
      role: 'owner',
      sessionId: randomUUID(),
      email: 'owner@ruvlora.com',
      aal: 'aal1',
    });
    const aal1Rejected = await request(server)
      .get('/admin/orders-probe')
      .set('Cookie', `ruvlora_admin_at=${forgedAal1AdminToken}`);
    expect(aal1Rejected.status).toBe(403);
    expect(aal1Rejected.body.code).toBe('MFA_REQUIRED');

    // Web customer token is also rejected on /admin/*
    const webCustomerToken = await authService.signAccessToken({
      sub: randomUUID(),
      appScope: 'web',
      role: 'customer',
      sessionId: randomUUID(),
      email: 'shopper@ruvlora.com',
      aal: 'aal1',
    });
    const webRejected = await request(server)
      .get('/admin/orders-probe')
      .set('Authorization', `Bearer ${webCustomerToken}`);
    expect(webRejected.status).toBe(401);

    // 2. Enroll TOTP authenticator on first login
    const enrollRes = await request(server)
      .post('/admin/auth/mfa/enroll')
      .set('Cookie', `ruvlora_admin_mfa=${challengeCookie}`)
      .send({});
    expect(enrollRes.status).toBe(200);
    expect(enrollRes.body.otpauthUri).toContain('otpauth://totp/');
    expect(enrollRes.body.manualSetupCode).toMatch(/^[A-Z2-7-]+$/);

    const rawSecret = (enrollRes.body.secret as string).trim();
    const validTotp = generateTotpCode(rawSecret);

    // 3. Complete 6-digit TOTP MFA verification -> issues 7d Remember Me + aal2 cookies
    const verifyRes = await request(server)
      .post('/admin/auth/mfa/verify')
      .set('Cookie', `ruvlora_admin_mfa=${challengeCookie}`)
      .send({ code: validTotp });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.admin).toMatchObject({
      email: 'owner@ruvlora.com',
      role: 'owner',
      mfaVerified: true,
    });

    const mfaCookies = verifyRes.headers['set-cookie'] as unknown as string[];
    const adminAccess = extractCookieValue(mfaCookies, 'ruvlora_admin_at')!;
    const adminRefresh = extractCookieValue(mfaCookies, 'ruvlora_admin_rt')!;
    expect(adminAccess).toBeTruthy();
    expect(adminRefresh).toBeTruthy();
    // Admin Remember Me capped strictly at 7 days (604,800s)
    expect(mfaCookies.some((c) => c.includes('Max-Age=604800'))).toBe(true);

    // 4. Protected /admin/* endpoints and /admin/auth/me now succeed with aal2 cookie
    const probeOk = await request(server)
      .get('/admin/orders-probe')
      .set('Cookie', `ruvlora_admin_at=${adminAccess}`);
    expect(probeOk.status).toBe(200);

    const meRes = await request(server)
      .get('/admin/auth/me')
      .set('Cookie', `ruvlora_admin_at=${adminAccess}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.admin.mfaVerified).toBe(true);
    expect(meRes.body.admin.permissions).toEqual(['orders.view']);

    // 5. Refresh rotates admin session while preserving aal2
    const refreshRes = await request(server)
      .post('/admin/auth/refresh')
      .set('Origin', 'http://localhost:3001')
      .set('Cookie', `ruvlora_admin_rt=${adminRefresh}`);
    expect(refreshRes.status).toBe(200);

    // 6. Logout revokes session & clears cookies
    const rotatedCookies = refreshRes.headers['set-cookie'] as unknown as string[];
    const rotatedRefresh = extractCookieValue(rotatedCookies, 'ruvlora_admin_rt')!;
    const logoutRes = await request(server)
      .post('/admin/auth/logout')
      .set('Origin', 'http://localhost:3001')
      .set('Cookie', `ruvlora_admin_rt=${rotatedRefresh}`);
    expect(logoutRes.status).toBe(200);
  });

  it('invalidates the pending mfa_challenge token after 5 wrong TOTP attempts and blocks re-enrollment', async () => {
    const server = app.getHttpServer();

    // First enroll owner properly
    const firstLogin = await request(server).post('/admin/auth/login').send({
      email: 'owner@ruvlora.com',
      password: 'OwnerBootstrap#2026!',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    const challenge1 = extractCookieValue(
      firstLogin.headers['set-cookie'] as unknown as string[],
      'ruvlora_admin_mfa',
    )!;
    const enrollRes = await request(server)
      .post('/admin/auth/mfa/enroll')
      .set('Cookie', `ruvlora_admin_mfa=${challenge1}`)
      .send({});
    const secret = enrollRes.body.secret as string;

    await request(server)
      .post('/admin/auth/mfa/verify')
      .set('Cookie', `ruvlora_admin_mfa=${challenge1}`)
      .send({ code: generateTotpCode(secret) });

    // Second login: enrollmentRequired must now be false, and /mfa/enroll must reject with 409!
    const secondLogin = await request(server).post('/admin/auth/login').send({
      email: 'owner@ruvlora.com',
      password: 'OwnerBootstrap#2026!',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(secondLogin.body.enrollmentRequired).toBe(false);
    const challenge2 = extractCookieValue(
      secondLogin.headers['set-cookie'] as unknown as string[],
      'ruvlora_admin_mfa',
    )!;

    const overwriteEnroll = await request(server)
      .post('/admin/auth/mfa/enroll')
      .set('Cookie', `ruvlora_admin_mfa=${challenge2}`)
      .send({});
    expect(overwriteEnroll.status).toBe(409);

    // 5 wrong 6-digit TOTP attempts invalidate challenge2 completely!
    for (let i = 0; i < 5; i += 1) {
      const badCode = '000000' === generateTotpCode(secret) ? '111111' : '000000';
      const wrongRes = await request(server)
        .post('/admin/auth/mfa/verify')
        .set('Cookie', `ruvlora_admin_mfa=${challenge2}`)
        .send({ code: badCode });
      expect([401, 429]).toContain(wrongRes.status);
    }

    // Even with the REAL 6-digit code, challenge2 is now dead and requires fresh password login!
    const afterInvalidated = await request(server)
      .post('/admin/auth/mfa/verify')
      .set('Cookie', `ruvlora_admin_mfa=${challenge2}`)
      .send({ code: generateTotpCode(secret) });
    expect([401, 429]).toContain(afterInvalidated.status);
  });

  it('returns idempotent TOTP secret and %20-encoded otpauth URI across repeated enroll calls', async () => {
    const server = app.getHttpServer();

    const loginRes = await request(server).post('/admin/auth/login').send({
      email: 'owner@ruvlora.com',
      password: 'OwnerBootstrap#2026!',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(loginRes.status).toBe(200);

    const challengeCookie = extractCookieValue(
      loginRes.headers['set-cookie'] as unknown as string[],
      'ruvlora_admin_mfa',
    )!;
    expect(challengeCookie).toBeTruthy();

    const firstEnroll = await request(server)
      .post('/admin/auth/mfa/enroll')
      .set('Cookie', `ruvlora_admin_mfa=${challengeCookie}`)
      .send({});
    expect(firstEnroll.status).toBe(200);
    expect(firstEnroll.body.otpauthUri).toContain('issuer=Ruvlora%20Admin');
    expect(firstEnroll.body.otpauthUri).not.toContain('+');

    // React Strict Mode double-mount issues a second enroll request on the same challenge
    const secondEnroll = await request(server)
      .post('/admin/auth/mfa/enroll')
      .set('Cookie', `ruvlora_admin_mfa=${challengeCookie}`)
      .send({});
    expect(secondEnroll.status).toBe(200);
    expect(secondEnroll.body).toEqual(firstEnroll.body);

    // TOTP generated from the first response verifies cleanly
    const verifyRes = await request(server)
      .post('/admin/auth/mfa/verify')
      .set('Cookie', `ruvlora_admin_mfa=${challengeCookie}`)
      .send({ code: generateTotpCode(firstEnroll.body.secret as string) });
    expect(verifyRes.status).toBe(200);
  });
});

describe('Admin two-factor is optional per admin, with "remember this device"', () => {
  let app: NestFastifyApplication;
  let store: InMemoryAdminAuthStore;
  let authService: AuthService;
  const ORIGIN = 'http://localhost:3001';
  const OWNER = { email: 'owner@ruvlora.com', password: 'OwnerBootstrap#2026!' };

  beforeEach(async () => {
    process.env.AUTH_JWT_SECRET =
      'test_jwt_secret_key_with_more_than_32_characters_for_hs256_signing';
    process.env.ADMIN_BOOTSTRAP_EMAIL = OWNER.email;
    process.env.ADMIN_BOOTSTRAP_PASSWORD = OWNER.password;
    process.env.ADMIN_URL = ORIGIN;

    store = new InMemoryAdminAuthStore();
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [AdminAuthController, AdminOrdersProbeController],
      providers: [
        AuthService,
        AuthSecurityService,
        AdminAuthService,
        AuthGuard,
        RolesGuard,
        { provide: AUTH_DB_PORT, useValue: store },
        { provide: ADMIN_AUTH_REPO_PORT, useValue: store },
        {
          provide: AuthMailerService,
          useValue: { sendEmailVerification: jest.fn(), sendPasswordReset: jest.fn() },
        },
        {
          provide: AntiFraudService,
          useValue: { verifyTurnstileToken: jest.fn().mockResolvedValue(true) },
        },
        {
          provide: PermissionsService,
          useValue: { forAdmin: jest.fn().mockResolvedValue(['orders.view']) },
        },
        { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    delete process.env.ADMIN_BOOTSTRAP_EMAIL;
    delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
    await app.close();
  });

  function cookiesOf(res: request.Response): string[] {
    return (res.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
  }

  function login(extraCookie?: string) {
    const req = request(app.getHttpServer()).post('/admin/auth/login');
    if (extraCookie) req.set('Cookie', extraCookie);
    return req.send({ ...OWNER, rememberMe: false, turnstileToken: 'valid-turnstile-token-12345' });
  }

  /** Bootstrap owner with an authenticator enrolled; returns its secret and aal2 cookies. */
  async function enrollOwner(rememberDevice = false) {
    const server = app.getHttpServer();
    const loginRes = await login();
    const challenge = extractCookieValue(cookiesOf(loginRes), 'ruvlora_admin_mfa')!;
    const enrollRes = await request(server)
      .post('/admin/auth/mfa/enroll')
      .set('Cookie', `ruvlora_admin_mfa=${challenge}`)
      .send({});
    const secret = enrollRes.body.secret as string;
    const verifyRes = await request(server)
      .post('/admin/auth/mfa/verify')
      .set('Cookie', `ruvlora_admin_mfa=${challenge}`)
      .send({ code: generateTotpCode(secret), rememberDevice });
    expect(verifyRes.status).toBe(200);
    const cookies = cookiesOf(verifyRes);
    return {
      secret,
      cookies,
      access: extractCookieValue(cookies, 'ruvlora_admin_at')!,
      refresh: extractCookieValue(cookies, 'ruvlora_admin_rt')!,
    };
  }

  /** Bootstrap owner with two-factor turned off; returns the password-only cookies. */
  async function ownerWithMfaOff() {
    await login(); // provisions the bootstrap owner
    store.admins[0]!.mfaEnabled = false;
    const res = await login();
    return {
      res,
      access: extractCookieValue(cookiesOf(res), 'ruvlora_admin_at')!,
      refresh: extractCookieValue(cookiesOf(res), 'ruvlora_admin_rt')!,
    };
  }

  it('signs an admin with two-factor off straight in with the password', async () => {
    const server = app.getHttpServer();
    const { res, access, refresh } = await ownerWithMfaOff();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ mfaRequired: false, admin: { mfaEnabled: false } });
    expect(access).toBeTruthy();
    // The challenge cookie is only cleared, never set.
    expect(extractCookieValue(cookiesOf(res), 'ruvlora_admin_mfa')).toBeFalsy();

    const probe = await request(server)
      .get('/admin/orders-probe')
      .set('Cookie', `ruvlora_admin_at=${access}`);
    expect(probe.status).toBe(200);

    const me = await request(server)
      .get('/admin/auth/me')
      .set('Cookie', `ruvlora_admin_at=${access}`);
    expect(me.status).toBe(200);
    expect(me.body.admin).toMatchObject({ mfaEnabled: false, mfaVerified: false });

    const refreshed = await request(server)
      .post('/admin/auth/refresh')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_rt=${refresh}`);
    expect(refreshed.status).toBe(200);
    expect(store.auditLogs.some((l) => l.eventType === 'login_success')).toBe(true);
  });

  it('still rejects a forged aal1 admin token that does not carry the two-factor-off marker', async () => {
    await login();
    const forged = await authService.signAccessToken({
      sub: store.admins[0]!.id,
      appScope: 'admin',
      role: 'owner',
      sessionId: randomUUID(),
      aal: 'aal1',
    });
    const res = await request(app.getHttpServer())
      .get('/admin/orders-probe')
      .set('Cookie', `ruvlora_admin_at=${forged}`);
    expect(res.status).toBe(403);
  });

  it('turns two-factor off only with the right password, and logs it', async () => {
    const server = app.getHttpServer();
    const { access } = await enrollOwner();

    const wrong = await request(server)
      .post('/admin/auth/mfa/disable')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`)
      .send({ password: 'not-the-password' });
    expect(wrong.status).toBe(401);
    expect(store.admins[0]!.mfaEnabled).toBe(true);

    const ok = await request(server)
      .post('/admin/auth/mfa/disable')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`)
      .send({ password: OWNER.password });
    expect(ok.status).toBe(200);
    expect(ok.body.admin).toMatchObject({ mfaEnabled: false, mfaEnrolledAt: null });
    expect(store.admins[0]!.totpSecretEncrypted).toBeNull();
    expect(store.auditLogs.some((l) => l.eventType === 'mfa_disabled')).toBe(true);

    const next = await login();
    expect(next.body.mfaRequired).toBe(false);
  });

  it('turns two-factor back on from the Account page with a fresh authenticator code', async () => {
    const server = app.getHttpServer();
    const { access } = await ownerWithMfaOff();

    const setup1 = await request(server)
      .post('/admin/auth/mfa/setup')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`)
      .send({});
    expect(setup1.status).toBe(200);
    expect(setup1.body.otpauthUri).toContain('otpauth://totp/');
    // A second call (React Strict Mode) returns the same pending secret.
    const setup2 = await request(server)
      .post('/admin/auth/mfa/setup')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`)
      .send({});
    expect(setup2.body.secret).toBe(setup1.body.secret);
    const secret = setup1.body.secret as string;

    const badCode = generateTotpCode(secret) === '000000' ? '111111' : '000000';
    const wrong = await request(server)
      .post('/admin/auth/mfa/enable')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`)
      .send({ code: badCode });
    expect(wrong.status).toBe(401);

    const enabled = await request(server)
      .post('/admin/auth/mfa/enable')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`)
      .send({ code: generateTotpCode(secret) });
    expect(enabled.status).toBe(200);
    expect(enabled.body.admin).toMatchObject({ mfaEnabled: true, mfaVerified: true });
    expect(store.sessions.every((s) => s.mfaVerified)).toBe(true);
    // The current session is upgraded to aal2, so it keeps working.
    const upgraded = extractCookieValue(cookiesOf(enabled), 'ruvlora_admin_at')!;
    const probe = await request(server)
      .get('/admin/orders-probe')
      .set('Cookie', `ruvlora_admin_at=${upgraded}`);
    expect(probe.status).toBe(200);

    const next = await login();
    expect(next.body).toMatchObject({ mfaRequired: true, enrollmentRequired: false });
  });

  it('refuses to refresh a password-only session once two-factor is back on', async () => {
    const { refresh } = await ownerWithMfaOff();
    store.admins[0]!.mfaEnabled = true;
    store.admins[0]!.mfaEnrolledAt = new Date();

    const res = await request(app.getHttpServer())
      .post('/admin/auth/refresh')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_rt=${refresh}`);
    expect(res.status).toBe(401);
  });

  it('remembers a device for 30 days and forgets it on "sign out everywhere"', async () => {
    const server = app.getHttpServer();
    const { cookies, access } = await enrollOwner(true);
    expect(
      cookies.some((c) => c.startsWith('ruvlora_admin_td=') && c.includes('Max-Age=2592000')),
    ).toBe(true);
    const device = extractCookieValue(cookies, 'ruvlora_admin_td')!;

    const trusted = await login(`ruvlora_admin_td=${device}`);
    expect(trusted.body.mfaRequired).toBe(false);
    const trustedAccess = extractCookieValue(cookiesOf(trusted), 'ruvlora_admin_at')!;
    const probe = await request(server)
      .get('/admin/orders-probe')
      .set('Cookie', `ruvlora_admin_at=${trustedAccess}`);
    expect(probe.status).toBe(200);
    expect(store.auditLogs.some((l) => l.eventType === 'trusted_device_used')).toBe(true);

    const me = await request(server)
      .get('/admin/auth/me')
      .set('Cookie', `ruvlora_admin_at=${access}`);
    expect(me.body.admin.trustedDeviceCount).toBe(1);

    await request(server)
      .post('/admin/auth/logout-all')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`);

    const afterRevoke = await login(`ruvlora_admin_td=${device}`);
    expect(afterRevoke.body.mfaRequired).toBe(true);
  });

  it('does not let a remembered device of one admin skip two-factor for another', async () => {
    const { cookies } = await enrollOwner(true);
    const device = extractCookieValue(cookies, 'ruvlora_admin_td')!;
    store.trustedDevices[0]!.adminId = randomUUID();

    const res = await login(`ruvlora_admin_td=${device}`);
    expect(res.body.mfaRequired).toBe(true);
  });

  it('"forget remembered devices" revokes them without signing out', async () => {
    const server = app.getHttpServer();
    const { cookies, access } = await enrollOwner(true);
    const device = extractCookieValue(cookies, 'ruvlora_admin_td')!;

    const res = await request(server)
      .post('/admin/auth/trusted-devices/revoke')
      .set('Origin', ORIGIN)
      .set('Cookie', `ruvlora_admin_at=${access}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.revokedCount).toBe(1);

    expect((await login(`ruvlora_admin_td=${device}`)).body.mfaRequired).toBe(true);
    const probe = await request(server)
      .get('/admin/orders-probe')
      .set('Cookie', `ruvlora_admin_at=${access}`);
    expect(probe.status).toBe(200);
  });
});
