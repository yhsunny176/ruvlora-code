import { Controller, Get, UseGuards } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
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
import { Roles } from '../src/modules/auth/roles.decorator';
import { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type {
  AuthAttempt,
  AuthAuditLog,
  AuthSession,
  AuthToken,
  CustomerProfile,
} from '../src/database/schema';

@Controller('admin/probe')
@UseGuards(AuthGuard, RolesGuard)
class AdminProbeController {
  @Get()
  @Roles('owner', 'manager', 'staff')
  probe() {
    return { adminAccess: true };
  }
}

class InMemoryCustomerAuthStore implements AuthDatabasePort, CustomerAuthRepositoryPort {
  profiles: CustomerProfile[] = [];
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
      emailVerifiedAt: null,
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
    profile.updatedAt = now;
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
    const found = this.sessions.find((s) => s.tokenHash === tokenHash && s.appScope === appScope);
    return found ? { ...found } : null;
  }

  async findSessionById(id: string, appScope: 'web' | 'admin'): Promise<AuthSession | null> {
    const found = this.sessions.find((s) => s.id === id && s.appScope === appScope);
    return found ? { ...found } : null;
  }

  async rotateSessionAtomic(params: {
    currentSessionId: string;
    now: Date;
    nextSession: {
      userId: string;
      appScope: 'web' | 'admin';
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
        s.rotatedAt === null &&
        s.revokedAt === null &&
        s.expiresAt.getTime() > params.now.getTime(),
    );
    if (!current) {
      return null;
    }
    current.rotatedAt = params.now;
    return this.createSession({
      ...params.nextSession,
      parentSessionId: current.id,
    });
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
    for (const session of this.sessions) {
      if (session.familyId === familyId && session.revokedAt === null) {
        session.revokedAt = now;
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
    for (const session of this.sessions) {
      if (
        session.userId === userId &&
        session.appScope === appScope &&
        session.revokedAt === null
      ) {
        session.revokedAt = now;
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

describe('CustomerAuthController & Cookie AuthGuard (Task A4c Supertest Flow)', () => {
  let app: NestFastifyApplication;
  let store: InMemoryCustomerAuthStore;
  let sentVerificationUrls: string[] = [];

  beforeEach(async () => {
    process.env.AUTH_JWT_SECRET =
      'test_jwt_secret_key_with_more_than_32_characters_for_hs256_signing';
    process.env.STOREFRONT_URL = 'http://localhost:3000';
    process.env.ADMIN_URL = 'http://localhost:3001';

    store = new InMemoryCustomerAuthStore();
    sentVerificationUrls = [];

    const mailerMock = {
      sendEmailVerification: jest.fn(async (params: { verifyUrl: string }) => {
        sentVerificationUrls.push(params.verifyUrl);
        return { delivered: true, provider: 'brevo' as const };
      }),
      sendPasswordReset: jest.fn(),
    };

    const antiFraudMock = {
      verifyTurnstileToken: jest.fn().mockResolvedValue(true),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [CustomerAuthController, AdminProbeController],
      providers: [
        AuthService,
        AuthSecurityService,
        CustomerAuthService,
        AuthGuard,
        RolesGuard,
        { provide: AUTH_DB_PORT, useValue: store },
        { provide: CUSTOMER_AUTH_REPO_PORT, useValue: store },
        { provide: AuthMailerService, useValue: mailerMock },
        { provide: AntiFraudService, useValue: antiFraudMock },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it('completes register -> unverified gate -> verify-email -> email & BD phone login -> refresh rotation & replay family revocation -> logout', async () => {
    const server = app.getHttpServer();

    // 1. Register new customer with email + optional BD phone
    const registerRes = await request(server).post('/auth/register').send({
      fullName: 'Nusrat Jahan',
      email: 'Nusrat@Ruvlora.com',
      phone: '01712345678',
      password: 'Perfume2026',
      confirmPassword: 'Perfume2026',
      acceptTerms: true,
      turnstileToken: 'valid-turnstile-token-12345',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.requiresEmailVerification).toBe(true);
    expect(sentVerificationUrls).toHaveLength(1);
    expect(store.profiles[0]?.phone).toBe('+8801712345678');

    // 2. Wrong password on unverified account returns 401 INVALID_CREDENTIALS (never leaks unverified status!)
    const wrongPassUnverified = await request(server).post('/auth/login').send({
      identifier: 'nusrat@ruvlora.com',
      password: 'WrongPassword99',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(wrongPassUnverified.status).toBe(401);
    expect(wrongPassUnverified.body.code).toBe('INVALID_CREDENTIALS');

    // 3. Correct password BEFORE email verification returns 403 EMAIL_NOT_VERIFIED
    const unverifiedLogin = await request(server).post('/auth/login').send({
      identifier: 'nusrat@ruvlora.com',
      password: 'Perfume2026',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.code).toBe('EMAIL_NOT_VERIFIED');

    // 4. Verify email using single-use token from verification link
    const verifyUrl = new URL(sentVerificationUrls[0]!);
    const rawVerifyToken = verifyUrl.searchParams.get('token')!;
    const verifyRes = await request(server)
      .post('/auth/verify-email')
      .send({ token: rawVerifyToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verified).toBe(true);

    // Replaying the same email verification token fails with 400
    const replayVerify = await request(server)
      .post('/auth/verify-email')
      .send({ token: rawVerifyToken });
    expect(replayVerify.status).toBe(400);

    // 5. Login using Bangladesh phone number (`01712345678`) + Remember Me (30 days)
    const loginRes = await request(server).post('/auth/login').send({
      identifier: '01712345678',
      password: 'Perfume2026',
      rememberMe: true,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user).toMatchObject({
      email: 'nusrat@ruvlora.com',
      phone: '+8801712345678',
      fullName: 'Nusrat Jahan',
      emailVerified: true,
    });

    const loginCookies = loginRes.headers['set-cookie'] as unknown as string[];
    expect(loginCookies).toHaveLength(2);
    expect(loginCookies[0]).toContain('HttpOnly');
    expect(loginCookies[1]).toContain('Max-Age=2592000');

    const access1 = extractCookieValue(loginCookies, 'ruvlora_web_at')!;
    const refresh1 = extractCookieValue(loginCookies, 'ruvlora_web_rt')!;
    expect(access1).toBeTruthy();
    expect(refresh1).toBeTruthy();

    // 6. GET /auth/me succeeds with scoped web HttpOnly cookie
    const meRes = await request(server).get('/auth/me').set('Cookie', `ruvlora_web_at=${access1}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('nusrat@ruvlora.com');

    // 6b. GET /auth/session only reports which session cookies exist, so guests skip the 401 probe
    const guestSession = await request(server).get('/auth/session');
    expect(guestSession.status).toBe(200);
    expect(guestSession.body).toEqual({ access: false, refresh: false });
    const refreshOnly = await request(server)
      .get('/auth/session')
      .set('Cookie', `ruvlora_web_rt=${refresh1}; ruvlora_admin_at=other-app`);
    expect(refreshOnly.body).toEqual({ access: false, refresh: true });
    const bothCookies = await request(server)
      .get('/auth/session')
      .set('Cookie', `ruvlora_web_at=${access1}; ruvlora_web_rt=${refresh1}`);
    expect(bothCookies.body).toEqual({ access: true, refresh: true });
    expect(bothCookies.headers['cache-control']).toBe('no-store');

    // 7. Cross-app isolation: web cookie AND web Bearer JWT are strictly rejected on /admin/* routes
    const crossCookieAdmin = await request(server)
      .get('/admin/probe')
      .set('Cookie', `ruvlora_web_at=${access1}`);
    expect(crossCookieAdmin.status).toBe(401);

    const crossBearerAdmin = await request(server)
      .get('/admin/probe')
      .set('Authorization', `Bearer ${access1}`);
    expect(crossBearerAdmin.status).toBe(401);

    // 8. Refresh blocks untrusted Origin (CSRF guard)
    const csrfBlocked = await request(server)
      .post('/auth/refresh')
      .set('Origin', 'https://evil-phishing.example')
      .set('Cookie', `ruvlora_web_rt=${refresh1}`);
    expect(csrfBlocked.status).toBe(403);

    // 9. Valid refresh rotates token (refresh1 -> refresh2)
    const refreshRes = await request(server)
      .post('/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ruvlora_web_rt=${refresh1}`);
    expect(refreshRes.status).toBe(200);

    const rotatedCookies = refreshRes.headers['set-cookie'] as unknown as string[];
    const access2 = extractCookieValue(rotatedCookies, 'ruvlora_web_at')!;
    const refresh2 = extractCookieValue(rotatedCookies, 'ruvlora_web_rt')!;
    expect(refresh2).not.toBe(refresh1);

    // 10. REPLAY ATTACK: presenting already-rotated refresh1 revokes the ENTIRE family_id!
    const replayRefresh = await request(server)
      .post('/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ruvlora_web_rt=${refresh1}`);
    expect(replayRefresh.status).toBe(401);
    expect(replayRefresh.body.code).toBe('SESSION_COMPROMISED');
    expect(store.auditLogs.some((l) => l.eventType === 'refresh_reuse_detected')).toBe(true);

    // Child refresh2 AND access2 are now also revoked because the whole family was killed!
    const childAfterReplay = await request(server)
      .post('/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ruvlora_web_rt=${refresh2}`);
    expect(childAfterReplay.status).toBe(401);

    const meAfterFamilyRevoke = await request(server)
      .get('/auth/me')
      .set('Cookie', `ruvlora_web_at=${access2}`);
    expect(meAfterFamilyRevoke.status).toBe(401);

    // 11. Fresh login + logout-all revokes active sessions and clears cookies
    const secondLogin = await request(server).post('/auth/login').send({
      identifier: 'nusrat@ruvlora.com',
      password: 'Perfume2026',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    const secondCookies = secondLogin.headers['set-cookie'] as unknown as string[];
    const access3 = extractCookieValue(secondCookies, 'ruvlora_web_at')!;

    const logoutAllRes = await request(server)
      .post('/auth/logout-all')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ruvlora_web_at=${access3}`);
    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.allDevices).toBe(true);

    const meAfterLogout = await request(server)
      .get('/auth/me')
      .set('Cookie', `ruvlora_web_at=${access3}`);
    expect(meAfterLogout.status).toBe(401);
  });

  it('prevents enumeration on resend-verification and locks out after 5 failed login attempts', async () => {
    const server = app.getHttpServer();

    await request(server).post('/auth/register').send({
      fullName: 'Farhana Karim',
      email: 'farhana@ruvlora.com',
      phone: '01812345679',
      password: 'Perfume2026',
      confirmPassword: 'Perfume2026',
      acceptTerms: true,
      turnstileToken: 'valid-turnstile-token-12345',
    });

    // Resend verification for unknown email returns identical 200 shape without sending mail
    const unknownResend = await request(server).post('/auth/resend-verification').send({
      email: 'nobody@ruvlora.com',
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(unknownResend.status).toBe(200);
    expect(sentVerificationUrls).toHaveLength(1);

    // Resend verification for unverified account dispatches a fresh link
    const validResend = await request(server).post('/auth/resend-verification').send({
      email: 'farhana@ruvlora.com',
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(validResend.status).toBe(200);
    expect(sentVerificationUrls).toHaveLength(2);

    // 5 failed login attempts trigger 429 rate-limit lockout on the 6th attempt
    for (let i = 0; i < 5; i += 1) {
      const fail = await request(server).post('/auth/login').send({
        identifier: 'farhana@ruvlora.com',
        password: 'WrongPassword99',
        rememberMe: false,
        turnstileToken: 'valid-turnstile-token-12345',
      });
      expect(fail.status).toBe(401);
    }

    const lockedAttempt = await request(server).post('/auth/login').send({
      identifier: 'farhana@ruvlora.com',
      password: 'Perfume2026',
      rememberMe: false,
      turnstileToken: 'valid-turnstile-token-12345',
    });
    expect(lockedAttempt.status).toBe(429);
    expect(lockedAttempt.body.code).toBe('AUTH_RATE_LIMITED');
  });

  describe('register with an email or phone that already has an account (owner decision 2026-12-10)', () => {
    const register = (email: string, phone: string) =>
      request(app.getHttpServer()).post('/auth/register').send({
        fullName: 'Sadia Islam',
        email,
        phone,
        password: 'Perfume2026',
        confirmPassword: 'Perfume2026',
        acceptTerms: true,
        turnstileToken: 'valid-turnstile-token-12345',
      });
    const verifyLatest = (index: number) =>
      request(app.getHttpServer())
        .post('/auth/verify-email')
        .send({ token: new URL(sentVerificationUrls[index]!).searchParams.get('token') });

    it('re-sends the link while unverified, then refuses a verified email with EMAIL_IN_USE', async () => {
      expect((await register('sadia@ruvlora.com', '01912345678')).status).toBe(201);

      // Still unverified: registering again re-sends the link instead of refusing
      const again = await register('sadia@ruvlora.com', '01912345678');
      expect(again.status).toBe(201);
      expect(sentVerificationUrls).toHaveLength(2);

      await verifyLatest(1);

      const emailTaken = await register('Sadia@Ruvlora.com', '01512345678');
      expect(emailTaken.status).toBe(409);
      expect(emailTaken.body.code).toBe('EMAIL_IN_USE');
      expect(emailTaken.body.message).toMatch(/already has an account/i);
      expect(sentVerificationUrls).toHaveLength(2);
      expect(store.profiles).toHaveLength(1);
    });

    it('refuses a phone already linked to another account with PHONE_IN_USE', async () => {
      expect((await register('sadia@ruvlora.com', '01912345678')).status).toBe(201);
      const phoneTaken = await register('other@ruvlora.com', '+8801912345678');
      expect(phoneTaken.status).toBe(409);
      expect(phoneTaken.body.code).toBe('PHONE_IN_USE');
      expect(phoneTaken.body.message).toMatch(/already linked to another/i);

      expect(sentVerificationUrls).toHaveLength(1);
      expect(store.profiles).toHaveLength(1);
    });
  });

  describe('PATCH /auth/profile (Task A5d)', () => {
    async function registerVerifyAndLogin(
      server: ReturnType<NestFastifyApplication['getHttpServer']>,
      input: { fullName: string; email: string; phone: string },
    ): Promise<string> {
      await request(server)
        .post('/auth/register')
        .send({
          ...input,
          password: 'Perfume2026',
          confirmPassword: 'Perfume2026',
          acceptTerms: true,
          turnstileToken: 'valid-turnstile-token-12345',
        });
      const verifyUrl = new URL(sentVerificationUrls[sentVerificationUrls.length - 1]!);
      await request(server)
        .post('/auth/verify-email')
        .send({ token: verifyUrl.searchParams.get('token') });

      const loginRes = await request(server).post('/auth/login').send({
        identifier: input.email,
        password: 'Perfume2026',
        rememberMe: false,
        turnstileToken: 'valid-turnstile-token-12345',
      });
      expect(loginRes.status).toBe(200);
      return extractCookieValue(
        loginRes.headers['set-cookie'] as unknown as string[],
        'ruvlora_web_at',
      )!;
    }

    it('updates full name and normalized BD phone, records an audit log, and persists for /auth/me', async () => {
      const server = app.getHttpServer();
      const access = await registerVerifyAndLogin(server, {
        fullName: 'Tanvir Ahmed',
        email: 'tanvir@ruvlora.com',
        phone: '01812345678',
      });

      const res = await request(server)
        .patch('/auth/profile')
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', `ruvlora_web_at=${access}`)
        .send({ fullName: '  Tanvir Hasan Ahmed ', phone: '01912-345678' });

      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.body.user).toMatchObject({
        email: 'tanvir@ruvlora.com',
        fullName: 'Tanvir Hasan Ahmed',
        phone: '+8801912345678',
        phoneVerified: false,
        role: 'customer',
      });

      const auditEntry = store.auditLogs.find((l) => l.eventType === 'profile_updated');
      expect(auditEntry?.metadataJson).toEqual({ fullNameChanged: true, phoneChanged: true });
      expect(JSON.stringify(auditEntry?.metadataJson)).not.toContain('8801912345678');

      const meRes = await request(server).get('/auth/me').set('Cookie', `ruvlora_web_at=${access}`);
      expect(meRes.body.user.fullName).toBe('Tanvir Hasan Ahmed');
      expect(meRes.body.user.phone).toBe('+8801912345678');

      // Empty phone removes the number; omitted phone keeps it untouched
      const cleared = await request(server)
        .patch('/auth/profile')
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', `ruvlora_web_at=${access}`)
        .send({ fullName: 'Tanvir Hasan Ahmed', phone: '' });
      expect(cleared.status).toBe(200);
      expect(cleared.body.user.phone).toBeNull();
    });

    it('rejects a phone number already owned by another customer with 409 PHONE_IN_USE', async () => {
      const server = app.getHttpServer();
      await registerVerifyAndLogin(server, {
        fullName: 'Owner Customer',
        email: 'owner@ruvlora.com',
        phone: '01712345678',
      });
      const access = await registerVerifyAndLogin(server, {
        fullName: 'Second Customer',
        email: 'second@ruvlora.com',
        phone: '01612345678',
      });

      const res = await request(server)
        .patch('/auth/profile')
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', `ruvlora_web_at=${access}`)
        .send({ fullName: 'Second Customer', phone: '+8801712345678' });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('PHONE_IN_USE');
      expect(store.profiles.find((p) => p.email === 'second@ruvlora.com')?.phone).toBe(
        '+8801612345678',
      );
    });

    it('rejects unauthenticated, cross-origin (CSRF), and invalid payload requests', async () => {
      const server = app.getHttpServer();

      const unauthenticated = await request(server)
        .patch('/auth/profile')
        .set('Origin', 'http://localhost:3000')
        .send({ fullName: 'Nobody Here' });
      expect(unauthenticated.status).toBe(401);

      const access = await registerVerifyAndLogin(server, {
        fullName: 'Rafi Islam',
        email: 'rafi@ruvlora.com',
        phone: '01312345678',
      });

      const csrf = await request(server)
        .patch('/auth/profile')
        .set('Origin', 'https://evil-phishing.example')
        .set('Cookie', `ruvlora_web_at=${access}`)
        .send({ fullName: 'Hijacked Name' });
      expect(csrf.status).toBe(403);
      expect(store.profiles.find((p) => p.email === 'rafi@ruvlora.com')?.fullName).toBe(
        'Rafi Islam',
      );

      const invalid = await request(server)
        .patch('/auth/profile')
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', `ruvlora_web_at=${access}`)
        .send({ fullName: 'R', phone: '01212345678' });
      expect(invalid.status).toBe(400);

      // Revoked session (logout-all) can no longer update the profile
      await request(server)
        .post('/auth/logout-all')
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', `ruvlora_web_at=${access}`);
      const revoked = await request(server)
        .patch('/auth/profile')
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', `ruvlora_web_at=${access}`)
        .send({ fullName: 'Rafi Updated' });
      expect(revoked.status).toBe(401);
    });
  });
});
