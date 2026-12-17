import { HttpException, HttpStatus } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import {
  buildAuthCookiePair,
  buildClearAuthCookies,
  computeSessionExpiresAt,
  getAuthCookieNames,
  readScopedAuthCookie,
  verifyCsrfOrigin,
} from '../src/modules/auth/auth-cookies.util';
import { AuthMailerService } from '../src/modules/auth/auth-mailer.service';
import {
  AuthSecurityService,
  type AuthDatabasePort,
} from '../src/modules/auth/auth-security.service';
import type { AuthAttempt, AuthAuditLog, AuthToken } from '../src/database/schema';

/**
 * In-memory fake implementation of AuthDatabasePort so lockout, single-use token
 * consumption, and audit logging are tested through real state transitions.
 */
class InMemoryAuthDbFake implements AuthDatabasePort {
  tokens: AuthToken[] = [];
  attempts: AuthAttempt[] = [];
  auditLogs: AuthAuditLog[] = [];
  private seq = 1;

  private nextId(): string {
    const hex = (this.seq++).toString(16).padStart(12, '0');
    return `00000000-0000-4000-8000-${hex}`;
  }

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
      id: this.nextId(),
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
    const match = this.tokens.find(
      (t) =>
        t.tokenHash === params.tokenHash &&
        t.appScope === params.appScope &&
        t.purpose === params.purpose &&
        t.usedAt === null &&
        t.expiresAt.getTime() > params.now.getTime(),
    );
    if (!match) {
      return null;
    }
    match.usedAt = params.now;
    return { ...match };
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
      const target = this.attempts.find((a) => a.id === params.existingId);
      if (target) {
        target.ipAddress = params.ipAddress;
        target.failedCount = params.failedCount;
        target.lockedUntil = params.lockedUntil;
        target.windowStartedAt = params.windowStartedAt;
        target.updatedAt = params.now;
        return { ...target };
      }
    }
    const created: AuthAttempt = {
      id: this.nextId(),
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
      id: this.nextId(),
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
}

describe('auth-cookies.util (Cookie Attributes, Isolation & CSRF Origin Guard)', () => {
  it('uses __Host- prefixed HttpOnly Secure SameSite=Lax cookies without Domain in production', () => {
    const names = getAuthCookieNames('web', true);
    expect(names).toEqual({
      access: '__Host-ruvlora_web_at',
      refresh: '__Host-ruvlora_web_rt',
    });

    const cookies = buildAuthCookiePair({
      scope: 'web',
      accessToken: 'jwt-access-token',
      refreshToken: 'opaque-refresh-token',
      rememberMe: true,
      isSecure: true,
    });

    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toContain('__Host-ruvlora_web_at=jwt-access-token');
    expect(cookies[0]).toContain('Path=/');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('Secure');
    expect(cookies[0]).toContain('SameSite=Lax');
    expect(cookies[0]).toContain('Max-Age=900');
    expect(cookies[0]).not.toContain('Domain=');

    // Web persistent Remember Me = 30 days (2,592,000s)
    expect(cookies[1]).toContain('__Host-ruvlora_web_rt=opaque-refresh-token');
    expect(cookies[1]).toContain('Max-Age=2592000');
    expect(cookies[1]).not.toContain('Domain=');
  });

  it('caps Admin persistent Remember Me cookies at 7 days and omits Max-Age when rememberMe is false', () => {
    const persistentAdmin = buildAuthCookiePair({
      scope: 'admin',
      accessToken: 'admin-jwt',
      refreshToken: 'admin-rt',
      rememberMe: true,
      isSecure: true,
    });
    // 7 days = 604,800s
    expect(persistentAdmin[1]).toContain('__Host-ruvlora_admin_rt=admin-rt');
    expect(persistentAdmin[1]).toContain('Max-Age=604800');

    const sessionOnlyAdmin = buildAuthCookiePair({
      scope: 'admin',
      accessToken: 'admin-jwt',
      refreshToken: 'admin-rt',
      rememberMe: false,
      isSecure: true,
    });
    expect(sessionOnlyAdmin[0]).not.toContain('Max-Age=');
    expect(sessionOnlyAdmin[0]).not.toContain('Expires=');
    expect(sessionOnlyAdmin[1]).not.toContain('Max-Age=');
    expect(sessionOnlyAdmin[1]).not.toContain('Expires=');
  });

  it('computes server-side session TTLs accurately for web (24h/30d) and admin (12h/7d)', () => {
    const base = new Date('2026-11-27T00:00:00.000Z');

    expect(computeSessionExpiresAt('web', false, base).getTime() - base.getTime()).toBe(
      24 * 60 * 60 * 1000,
    );
    expect(computeSessionExpiresAt('web', true, base).getTime() - base.getTime()).toBe(
      30 * 24 * 60 * 60 * 1000,
    );
    expect(computeSessionExpiresAt('admin', false, base).getTime() - base.getTime()).toBe(
      12 * 60 * 60 * 1000,
    );
    expect(computeSessionExpiresAt('admin', true, base).getTime() - base.getTime()).toBe(
      7 * 24 * 60 * 60 * 1000,
    );
  });

  it('prevents cross-app cookie contamination and blocks non-__Host- fallback in production', () => {
    const header = '__Host-ruvlora_web_at=web-token; ruvlora_admin_at=forged-subdomain-cookie';

    expect(readScopedAuthCookie(header, 'admin', 'access', 'production')).toBeNull();
    expect(readScopedAuthCookie(header, 'web', 'access', 'production')).toBe('web-token');

    // Local HTTP development allows non-__Host- cookie names
    expect(
      readScopedAuthCookie('ruvlora_admin_at=dev-admin', 'admin', 'access', 'development'),
    ).toBe('dev-admin');

    const cleared = buildClearAuthCookies('admin', true);
    expect(cleared[0]).toContain('__Host-ruvlora_admin_at=;');
    expect(cleared[0]).toContain('Max-Age=0');
  });

  it('enforces strict Origin / Referer CSRF verification on cookie-authenticated mutations', () => {
    const allowedOrigins = [
      'https://ruvlora.com',
      'https://admin.ruvlora.com',
      'https://ruvlora-web-*.vercel.app',
    ];

    expect(
      verifyCsrfOrigin({
        origin: 'https://ruvlora.com',
        allowedOrigins,
      }),
    ).toBe(true);

    expect(
      verifyCsrfOrigin({
        origin: undefined,
        referer: 'https://admin.ruvlora.com/orders?page=2',
        allowedOrigins,
      }),
    ).toBe(true);

    expect(
      verifyCsrfOrigin({
        origin: 'https://ruvlora-web-git-dev-team.vercel.app',
        allowedOrigins,
      }),
    ).toBe(true);

    // Reject missing Origin + Referer
    expect(
      verifyCsrfOrigin({
        origin: undefined,
        referer: undefined,
        allowedOrigins,
      }),
    ).toBe(false);

    // Reject untrusted cross-site Origin
    expect(
      verifyCsrfOrigin({
        origin: 'https://evil-attacker.example',
        allowedOrigins,
      }),
    ).toBe(false);
  });
});

describe('AuthSecurityService (Lockout, SHA-256 Single-Use Tokens & Password Hashing)', () => {
  let fakeDb: InMemoryAuthDbFake;
  let service: AuthSecurityService;

  beforeEach(() => {
    fakeDb = new InMemoryAuthDbFake();
    service = new AuthSecurityService(fakeDb);
  });

  it('stores only SHA-256 token hashes and enforces atomic single-use consumption', async () => {
    const now = new Date('2026-11-27T05:00:00.000Z');
    const userId = '123e4567-e89b-12d3-a456-426614174001';

    const issued = await service.issueToken({
      userId,
      appScope: 'web',
      purpose: 'password_reset',
      now,
    });

    expect(issued.rawToken.length).toBeGreaterThanOrEqual(40);
    expect(issued.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(issued.tokenHash).not.toBe(issued.rawToken);
    expect(fakeDb.tokens[0]?.tokenHash).toBe(issued.tokenHash);

    // Wrong purpose cannot consume token
    const wrongPurpose = await service.consumeSingleUseToken({
      rawToken: issued.rawToken,
      appScope: 'web',
      purpose: 'email_verify',
      now,
    });
    expect(wrongPurpose).toBeNull();

    // First valid consumption succeeds
    const firstConsume = await service.consumeSingleUseToken({
      rawToken: issued.rawToken,
      appScope: 'web',
      purpose: 'password_reset',
      now,
    });
    expect(firstConsume?.userId).toBe(userId);
    expect(firstConsume?.usedAt).toEqual(now);

    // Second replay consumption fails closed
    const replayConsume = await service.consumeSingleUseToken({
      rawToken: issued.rawToken,
      appScope: 'web',
      purpose: 'password_reset',
      now,
    });
    expect(replayConsume).toBeNull();
  });

  it('locks out after 5 failed login attempts in 15m, escalates 1m -> 5m -> 15m, and logs audit event without PII', async () => {
    const baseTime = new Date('2026-11-27T06:00:00.000Z');
    const identifier = 'Shopper@Ruvlora.com';
    const ip = '203.0.113.42';

    // Attempts 1..4 do not lock out yet
    for (let i = 1; i <= 4; i += 1) {
      const res = await service.recordFailedAttempt({
        scope: 'web_login',
        appScope: 'web',
        ipAddress: ip,
        identifier,
        now: new Date(baseTime.getTime() + i * 1000),
      });
      expect(res.locked).toBe(false);
    }

    await expect(
      service.assertNotLockedOut({
        scope: 'web_login',
        ipAddress: ip,
        identifier,
        now: new Date(baseTime.getTime() + 4500),
      }),
    ).resolves.toBeUndefined();

    // 5th failed attempt triggers 1-minute lockout + audit log
    const fifthAt = new Date(baseTime.getTime() + 5000);
    const fifth = await service.recordFailedAttempt({
      scope: 'web_login',
      appScope: 'web',
      ipAddress: ip,
      identifier,
      now: fifthAt,
    });
    expect(fifth.locked).toBe(true);
    expect(fifth.lockedUntil?.getTime() - fifthAt.getTime()).toBe(60_000);

    // Both same identifier from a DIFFERENT IP and same IP with a DIFFERENT identifier are locked (dual-key)
    await expect(
      service.assertNotLockedOut({
        scope: 'web_login',
        ipAddress: '198.51.100.99',
        identifier: 'shopper@ruvlora.com',
        now: new Date(fifthAt.getTime() + 10_000),
      }),
    ).rejects.toThrow(HttpException);

    try {
      await service.assertNotLockedOut({
        scope: 'web_login',
        ipAddress: ip,
        identifier: 'another@ruvlora.com',
        now: new Date(fifthAt.getTime() + 10_000),
      });
    } catch (err) {
      expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    }

    // 6th failure after 1m cooldown (still inside 15m window) escalates to 5 minutes
    const sixthAt = new Date(fifthAt.getTime() + 65_000);
    const sixth = await service.recordFailedAttempt({
      scope: 'web_login',
      appScope: 'web',
      ipAddress: ip,
      identifier,
      now: sixthAt,
    });
    expect(sixth.lockedUntil?.getTime() - sixthAt.getTime()).toBe(5 * 60_000);

    // 7th failure escalates to 15 minutes
    const seventhAt = new Date(sixthAt.getTime() + 5 * 60_000 + 1000);
    const seventh = await service.recordFailedAttempt({
      scope: 'web_login',
      appScope: 'web',
      ipAddress: ip,
      identifier,
      now: seventhAt,
    });
    expect(seventh.lockedUntil?.getTime() - seventhAt.getTime()).toBe(15 * 60_000);

    // Verify audit log recorded lockout_triggered and never stored raw email
    expect(fakeDb.auditLogs.some((l) => l.eventType === 'lockout_triggered')).toBe(true);
    expect(JSON.stringify(fakeDb.auditLogs)).not.toContain('shopper@ruvlora.com');
    expect(JSON.stringify(fakeDb.attempts)).not.toContain('shopper@ruvlora.com');
  });

  it('hashes passwords with scrypt, verifies in constant time, and scrubs secrets from audit metadata', async () => {
    const hash = await service.hashPassword('MaisonOud#2026');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await service.verifyPassword('MaisonOud#2026', hash)).toBe(true);
    expect(await service.verifyPassword('WrongPassword123!', hash)).toBe(false);

    // Constant-time dummy work for unknown accounts resolves cleanly
    await expect(service.equalizeDummyPasswordVerify('CandidatePass123')).resolves.toBeUndefined();

    await service.recordAuditEvent({
      appScope: 'web',
      eventType: 'login_failed',
      ipAddress: '203.0.113.5',
      metadataJson: {
        reason: 'invalid_password',
        password: 'should-be-redacted',
        rawToken: 'should-be-redacted',
      },
    });

    const meta = fakeDb.auditLogs[0]?.metadataJson ?? {};
    expect(meta['reason']).toBe('invalid_password');
    expect(meta['password']).toBeUndefined();
    expect(meta['rawToken']).toBeUndefined();
  });

  it('rejects malformed or wrong-length stored hashes without throwing', async () => {
    const good = await service.hashPassword('MaisonOud#2026');
    const [, salt, hex] = good.split('$');
    for (const stored of ['', 'bcrypt$a$b', 'scrypt$$abc', 'scrypt$salt$', 'scrypt$a$b$c']) {
      expect(await service.verifyPassword('MaisonOud#2026', stored)).toBe(false);
    }
    expect(await service.verifyPassword('MaisonOud#2026', `scrypt$${salt}$${hex!.slice(2)}`)).toBe(
      false,
    );
  });

  it('reuses one dummy hash for timing equalization', async () => {
    const spy = jest.spyOn(service, 'hashPassword');
    await service.equalizeDummyPasswordVerify('a');
    await service.equalizeDummyPasswordVerify('b');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('issues tokens with the purpose default TTL and singleUse true', async () => {
    const now = new Date('2026-11-27T05:00:00.000Z');
    const ttl = async (purpose: 'email_verify' | 'password_reset' | 'mfa_challenge') =>
      (
        await service.issueToken({ userId: 'u', appScope: 'web', purpose, now })
      ).expiresAt.getTime() - now.getTime();
    expect(await ttl('email_verify')).toBe(24 * 60 * 60_000);
    expect(await ttl('password_reset')).toBe(30 * 60_000);
    expect(await ttl('mfa_challenge')).toBe(10 * 60_000);
    expect(fakeDb.tokens.every((t) => t.singleUse)).toBe(true);

    const custom = await service.issueToken({
      userId: 'u',
      appScope: 'admin',
      purpose: 'mfa_challenge',
      ttlMs: 1000,
      singleUse: false,
      now,
    });
    expect(custom.expiresAt.getTime() - now.getTime()).toBe(1000);
    expect(fakeDb.tokens.at(-1)?.singleUse).toBe(false);
  });

  it('consumes a token with surrounding whitespace, and refuses short or expired ones without a usable match', async () => {
    const now = new Date('2026-11-27T05:00:00.000Z');
    const issued = await service.issueToken({
      userId: 'u',
      appScope: 'web',
      purpose: 'email_verify',
      now,
    });
    const consume = jest.spyOn(fakeDb, 'consumeUnusedTokenAtomic');

    // Shorter than 16 chars after trimming → null, store never queried
    expect(
      await service.consumeSingleUseToken({
        rawToken: '  short-token  ',
        appScope: 'web',
        purpose: 'email_verify',
      }),
    ).toBeNull();
    expect(consume).not.toHaveBeenCalled();

    // One millisecond past expiry → null
    const expiredAt = new Date(issued.expiresAt.getTime() + 1);
    expect(
      await service.consumeSingleUseToken({
        rawToken: issued.rawToken,
        appScope: 'web',
        purpose: 'email_verify',
        now: expiredAt,
      }),
    ).toBeNull();

    // Wrong app scope never consumes another app's token
    expect(
      await service.consumeSingleUseToken({
        rawToken: issued.rawToken,
        appScope: 'admin',
        purpose: 'email_verify',
        now,
      }),
    ).toBeNull();

    const ok = await service.consumeSingleUseToken({
      rawToken: `  ${issued.rawToken}\n`,
      appScope: 'web',
      purpose: 'email_verify',
      now,
    });
    expect(ok?.userId).toBe('u');
  });

  it('uses the real clock when no time is passed', async () => {
    const issued = await service.issueToken({
      userId: 'u',
      appScope: 'web',
      purpose: 'password_reset',
    });
    expect(issued.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(
      await service.consumeSingleUseToken({
        rawToken: issued.rawToken,
        appScope: 'web',
        purpose: 'password_reset',
      }),
    ).not.toBeNull();

    for (let i = 0; i < 3; i += 1) {
      await service.recordFailedAttempt({
        scope: 'register',
        appScope: 'web',
        ipAddress: '1.1.1.1',
      });
    }
    await expect(
      service.assertNotLockedOut({ scope: 'register', ipAddress: '1.1.1.1' }),
    ).rejects.toThrow(HttpException);
  });

  it('locks by IP alone when no identifier is given, with a 3-attempt threshold for register', async () => {
    const t0 = new Date('2026-11-27T06:00:00.000Z');
    const ip = '203.0.113.7';
    const at = (ms: number) => new Date(t0.getTime() + ms);

    for (let i = 1; i <= 2; i += 1) {
      const r = await service.recordFailedAttempt({
        scope: 'register',
        appScope: 'web',
        ipAddress: ip,
        now: at(i),
      });
      expect(r).toEqual({ locked: false, lockedUntil: null, failedCount: i });
    }
    const third = await service.recordFailedAttempt({
      scope: 'register',
      appScope: 'web',
      ipAddress: ip,
      userId: 'user-1',
      userAgent: 'UA',
      now: at(3),
    });
    expect(third.locked).toBe(true);
    expect(fakeDb.attempts).toHaveLength(1); // no identifier bucket created
    expect(fakeDb.attempts[0]?.identifierHash).toBeNull();
    expect(fakeDb.auditLogs.at(-1)).toMatchObject({
      userId: 'user-1',
      userAgent: 'UA',
      eventType: 'lockout_triggered',
    });

    // Same IP is blocked for any identifier; retryAfterSeconds rounds up
    const err = await service
      .assertNotLockedOut({
        scope: 'register',
        ipAddress: ip,
        identifier: 'x@y.z',
        now: at(3 + 500),
      })
      .catch((e: HttpException) => e);
    expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect((err as HttpException).getResponse()).toMatchObject({
      error: { code: 'AUTH_RATE_LIMITED', retryAfterSeconds: 60 },
    });

    // Another IP and another scope are not affected
    await expect(
      service.assertNotLockedOut({ scope: 'register', ipAddress: '198.51.100.1', now: at(10) }),
    ).resolves.toBeUndefined();
    await expect(
      service.assertNotLockedOut({ scope: 'web_login', ipAddress: ip, now: at(10) }),
    ).resolves.toBeUndefined();

    // Exactly at lockedUntil the lock has ended
    await expect(
      service.assertNotLockedOut({ scope: 'register', ipAddress: ip, now: at(3 + 60_000) }),
    ).resolves.toBeUndefined();
  });

  it('reports the latest lock across IP and identifier buckets', async () => {
    const now = new Date('2026-11-27T06:00:00.000Z');
    const idHash = service.hashIdentifier('a@b.c');
    fakeDb.attempts.push(
      {
        id: 'ip',
        scope: 'admin_login',
        identifierHash: null,
        ipAddress: '9.9.9.9',
        failedCount: 5,
        lockedUntil: new Date(now.getTime() + 30_000),
        windowStartedAt: now,
        updatedAt: now,
      },
      {
        id: 'id',
        scope: 'admin_login',
        identifierHash: idHash,
        ipAddress: '8.8.8.8',
        failedCount: 6,
        lockedUntil: new Date(now.getTime() + 300_000),
        windowStartedAt: now,
        updatedAt: now,
      },
    );
    const err = (await service
      .assertNotLockedOut({ scope: 'admin_login', ipAddress: '9.9.9.9', identifier: 'A@B.C ', now })
      .catch((e: unknown) => e)) as HttpException;
    expect(err.getResponse()).toMatchObject({ error: { retryAfterSeconds: 300 } });

    // Listed in the other order the latest still wins
    fakeDb.attempts.reverse();
    const again = (await service
      .assertNotLockedOut({ scope: 'admin_login', ipAddress: '9.9.9.9', identifier: 'a@b.c', now })
      .catch((e: unknown) => e)) as HttpException;
    expect(again.getResponse()).toMatchObject({ error: { retryAfterSeconds: 300 } });

    // recordFailedAttempt also returns the later of the two locks
    const res = await service.recordFailedAttempt({
      scope: 'admin_login',
      appScope: 'admin',
      ipAddress: '9.9.9.9',
      identifier: 'a@b.c',
      now,
    });
    expect(res.failedCount).toBe(7);
    expect(res.lockedUntil?.getTime()).toBe(now.getTime() + 15 * 60_000);
  });

  it('starts a new window after 15 minutes, but not while a lock is still running', async () => {
    const t0 = new Date('2026-11-27T06:00:00.000Z');
    const ip = '203.0.113.9';
    const fail = (ms: number) =>
      service.recordFailedAttempt({
        scope: 'forgot_password',
        appScope: 'web',
        ipAddress: ip,
        now: new Date(t0.getTime() + ms),
      });

    await fail(0);
    await fail(1);
    // 15 minutes after the window began, with no lock → count restarts at 1
    expect((await fail(15 * 60_000)).failedCount).toBe(1);

    await fail(15 * 60_000 + 1);
    const locked = await fail(15 * 60_000 + 2); // 3rd → locked 1 minute
    expect(locked.locked).toBe(true);

    // Force a long lock that outlives the window: next failure keeps counting
    fakeDb.attempts[0]!.lockedUntil = new Date(t0.getTime() + 40 * 60_000);
    const stillLocked = await fail(31 * 60_000);
    expect(stillLocked.failedCount).toBe(4);
  });

  it('clears only the matching buckets, with or without an identifier', async () => {
    const now = new Date('2026-11-27T06:00:00.000Z');
    const fail = (ipAddress: string, identifier?: string) =>
      service.recordFailedAttempt({
        scope: 'web_login',
        appScope: 'web',
        ipAddress,
        identifier,
        now,
      });
    await fail('1.1.1.1', 'a@b.c');
    await fail('2.2.2.2');

    await service.clearFailedAttempts({ scope: 'web_login', ipAddress: '2.2.2.2' });
    expect(fakeDb.attempts.map((a) => a.ipAddress)).toEqual(['1.1.1.1', '1.1.1.1']);

    await service.clearFailedAttempts({
      scope: 'web_login',
      ipAddress: '1.1.1.1',
      identifier: 'A@B.C',
    });
    expect(fakeDb.attempts).toHaveLength(0);
  });

  it('writes audit rows with nulls for missing fields and no metadata', async () => {
    await service.recordAuditEvent({ appScope: 'admin', eventType: 'logout' });
    expect(fakeDb.auditLogs[0]).toMatchObject({
      userId: null,
      sessionId: null,
      ipAddress: null,
      userAgent: null,
      metadataJson: null,
    });
  });
});

describe('AuthMailerService (Transactional Email Adapter & Safe Dev Fallback)', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalResendKey = process.env.RESEND_API_KEY;
  const originalBrevoKey = process.env.BREVO_API_KEY;
  const originalEmailFrom = process.env.AUTH_EMAIL_FROM;
  const originalFetch = global.fetch;

  const createConfig = (values: Record<string, string | undefined>): ConfigService =>
    ({
      get: jest.fn((key: string) => values[key]),
    }) as unknown as ConfigService;

  beforeEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.BREVO_API_KEY;
    delete process.env.AUTH_EMAIL_FROM;
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalResendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalResendKey;
    if (originalBrevoKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = originalBrevoKey;
    if (originalEmailFrom === undefined) delete process.env.AUTH_EMAIL_FROM;
    else process.env.AUTH_EMAIL_FROM = originalEmailFrom;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('uses safe logger fallback in development/test when RESEND_API_KEY is unset', async () => {
    process.env.NODE_ENV = 'development';
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    const mailer = new AuthMailerService(createConfig({}));
    const res = await mailer.sendEmailVerification({
      to: 'guest@ruvlora.com',
      fullName: 'Amina Rahman',
      verifyUrl: 'http://localhost:3000/verify-email?token=secret-token-value',
    });

    expect(res).toEqual({ delivered: false, provider: 'logger-fallback' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('dispatches via Resend HTTPS API when RESEND_API_KEY is configured and fails closed in prod if missing', async () => {
    process.env.NODE_ENV = 'production';
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'email_123' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const configuredMailer = new AuthMailerService(
      createConfig({
        RESEND_API_KEY: 're_live_key_123',
        AUTH_EMAIL_FROM: 'Ruvlora <no-reply@ruvlora.com>',
      }),
    );

    const sent = await configuredMailer.sendPasswordReset({
      to: 'admin@ruvlora.com',
      resetUrl: 'https://admin.ruvlora.com/reset-password?token=abc123token',
      appScope: 'admin',
    });

    expect(sent).toEqual({ delivered: true, provider: 'resend', messageId: 'email_123' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({ method: 'POST' }),
    );

    const unconfiguredProdMailer = new AuthMailerService(createConfig({}));
    await expect(
      unconfiguredProdMailer.sendPasswordReset({
        to: 'admin@ruvlora.com',
        resetUrl: 'https://admin.ruvlora.com/reset-password?token=abc123token',
        appScope: 'admin',
      }),
    ).rejects.toThrow('Transactional email provider is not configured');
  });

  it('dispatches via Brevo HTTPS API when BREVO_API_KEY is configured (no custom domain required)', async () => {
    process.env.NODE_ENV = 'production';
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: '<brevo-msg-001@smtp-relay.mailin.fr>' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const brevoMailer = new AuthMailerService(
      createConfig({
        BREVO_API_KEY: 'xkeysib-live-test-key',
        AUTH_EMAIL_FROM: 'Ruvlora Security <ruvlora.test@gmail.com>',
      }),
    );

    const sent = await brevoMailer.sendEmailVerification({
      to: 'any.customer@yahoo.com',
      fullName: 'Tanvir Ahmed',
      verifyUrl: 'https://ruvlora-web.vercel.app/verify-email?token=verify_token_123456',
    });

    expect(sent).toEqual({
      delivered: true,
      provider: 'brevo',
      messageId: '<brevo-msg-001@smtp-relay.mailin.fr>',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/smtp/email',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'api-key': 'xkeysib-live-test-key',
        }),
      }),
    );
  });

  it('normalizes missing angle brackets in AUTH_EMAIL_FROM and falls back safely on Resend 403 sandbox restriction in dev only', async () => {
    process.env.NODE_ENV = 'development';
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () =>
        JSON.stringify({ message: 'You can only send testing emails to your own email address.' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const devMailer = new AuthMailerService(
      createConfig({
        RESEND_API_KEY: 're_dev_key',
        AUTH_EMAIL_FROM: 'Ruvlora Security onboarding@resend.dev',
      }),
    );

    const devResult = await devMailer.sendEmailVerification({
      to: 'other.tester@example.com',
      fullName: 'Test User',
      verifyUrl: 'http://localhost:3000/verify-email?token=dev_token_123456',
    });

    expect(devResult).toEqual({ delivered: false, provider: 'logger-fallback' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        body: expect.stringContaining('"from":"Ruvlora Security <onboarding@resend.dev>"'),
      }),
    );

    // Production must NEVER fall back on Resend 403
    process.env.NODE_ENV = 'production';
    await expect(
      devMailer.sendEmailVerification({
        to: 'other.tester@example.com',
        fullName: 'Test User',
        verifyUrl: 'https://ruvlora.com/verify-email?token=prod_token_123456',
      }),
    ).rejects.toThrow('Failed to dispatch transactional security email');
  });
});
