import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { db } from '../src/database';
import type { AuthService } from '../src/modules/auth/auth.service';
import type { AuthMailerService } from '../src/modules/auth/auth-mailer.service';
import type { AuthSecurityService } from '../src/modules/auth/auth-security.service';
import {
  CustomerAuthService,
  type CustomerAuthRepositoryPort,
} from '../src/modules/auth/customer-auth.service';
import {
  addCustomerPhone,
  findCustomerIdByPhone,
} from '../src/modules/customers/customer-contacts';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { AuthSession, CustomerProfile } from '../src/database/schema';

jest.mock('../src/database', () => ({
  db: { select: jest.fn(), insert: jest.fn(), update: jest.fn(), transaction: jest.fn() },
}));
jest.mock('../src/modules/customers/customer-contacts', () => ({
  findCustomerIdByPhone: jest.fn(),
  addCustomerPhone: jest.fn(),
}));

const dialect = new PgDialect();
const NOW = Date.now();
const META = { ipAddress: '1.2.3.4', userAgent: 'jest' };
const USER = { id: 'p1', role: 'customer', sessionId: 's1' } as never;

const profile = (over: Partial<CustomerProfile> = {}): CustomerProfile => ({
  id: 'p1',
  authUserId: 'a1',
  customerId: null,
  email: 'a@b.co',
  phone: '+8801712345678',
  passwordHash: 'hash',
  fullName: 'Rahim',
  emailVerifiedAt: new Date(NOW - 1000),
  phoneVerifiedAt: null,
  isLocked: false,
  lockedUntil: null,
  createdAt: new Date(NOW),
  updatedAt: new Date(NOW),
  ...over,
});

const session = (over: Partial<AuthSession> = {}): AuthSession =>
  ({
    id: 's1',
    userId: 'p1',
    appScope: 'web',
    familyId: 'f1',
    tokenHash: 'th',
    rememberMe: false,
    rotatedAt: null,
    revokedAt: null,
    expiresAt: new Date(NOW + 60_000),
    ...over,
  }) as AuthSession;

const setup = (repoOver: Partial<CustomerAuthRepositoryPort> = {}) => {
  const repo = {
    findProfileByEmail: jest.fn().mockResolvedValue(null),
    findProfileByPhone: jest.fn().mockResolvedValue(null),
    findProfileById: jest.fn().mockResolvedValue(profile()),
    markEmailVerified: jest.fn(),
    createSession: jest.fn().mockResolvedValue(session()),
    findSessionByTokenHash: jest.fn().mockResolvedValue(session()),
    findSessionById: jest.fn().mockResolvedValue(session()),
    rotateSessionAtomic: jest.fn().mockResolvedValue(session({ id: 's2' })),
    revokeSessionByTokenHash: jest.fn().mockResolvedValue(null),
    revokeSessionFamily: jest.fn().mockResolvedValue(1),
    revokeAllUserSessions: jest.fn().mockResolvedValue(0),
    updateProfileDetails: jest.fn(),
    ...repoOver,
  } as unknown as jest.Mocked<CustomerAuthRepositoryPort>;
  const security = {
    assertNotLockedOut: jest.fn(),
    recordFailedAttempt: jest.fn(),
    clearFailedAttempts: jest.fn(),
    recordAuditEvent: jest.fn(),
    equalizeDummyPasswordVerify: jest.fn(),
    verifyPassword: jest.fn().mockResolvedValue(true),
    consumeSingleUseToken: jest.fn(),
    hashSha256: (v: string) => `h(${v})`,
    generateOpaqueToken: () => ({ rawToken: 'raw', tokenHash: 'next' }),
  };
  const auth = { signAccessToken: jest.fn().mockResolvedValue('jwt') };
  const antiFraud = { verifyTurnstileToken: jest.fn().mockResolvedValue(true) };
  const service = new CustomerAuthService(
    auth as unknown as AuthService,
    security as unknown as AuthSecurityService,
    {} as AuthMailerService,
    antiFraud as unknown as AntiFraudService,
    undefined,
    repo,
  );
  return { service, repo, security };
};

const login = (identifier = 'a@b.co') => ({
  identifier,
  password: 'pw',
  rememberMe: false,
  turnstileToken: 't',
});

describe('CustomerAuthService edge cases', () => {
  it('verifyEmail: a token for an account that no longer exists is an invalid link, no audit', async () => {
    const { service, repo, security } = setup({
      markEmailVerified: jest.fn().mockResolvedValue(null),
    });
    security.consumeSingleUseToken.mockResolvedValue({ userId: 'gone' });
    await expect(service.verifyEmail('tok', META)).rejects.toMatchObject({
      response: { code: 'INVALID_OR_EXPIRED_TOKEN' },
    });
    expect(repo.markEmailVerified).toHaveBeenCalledWith('gone', expect.any(Date));
    expect(security.recordAuditEvent).not.toHaveBeenCalled();
  });

  it('login: an identifier that is neither email nor BD phone is 400 before any lockout bookkeeping', async () => {
    const { service, security } = setup();
    await expect(service.login(login('not-a-thing'), META)).rejects.toMatchObject({
      status: 400,
      response: { code: 'INVALID_IDENTIFIER' },
    });
    expect(security.assertNotLockedOut).not.toHaveBeenCalled();
  });

  it('login: unknown identifier and password-less profile both run the dummy hash and count a failure', async () => {
    for (const found of [null, profile({ passwordHash: null })]) {
      const { service, security } = setup({
        findProfileByEmail: jest.fn().mockResolvedValue(found),
      });
      await expect(service.login(login(), META)).rejects.toMatchObject({
        status: 401,
        response: { code: 'INVALID_CREDENTIALS' },
      });
      expect(security.equalizeDummyPasswordVerify).toHaveBeenCalledWith('pw');
      expect(security.recordFailedAttempt).toHaveBeenCalledWith(
        expect.objectContaining({ scope: 'web_login', identifier: 'a@b.co' }),
      );
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ metadataJson: { reason: 'unknown_identifier' } }),
      );
      expect(security.verifyPassword).not.toHaveBeenCalled();
    }
  });

  it('login: phone identifiers look up by phone', async () => {
    const { service, repo } = setup({ findProfileByPhone: jest.fn().mockResolvedValue(profile()) });
    await service.login(login('01712345678'), META);
    expect(repo.findProfileByPhone).toHaveBeenCalledWith('+8801712345678');
    expect(repo.findProfileByEmail).not.toHaveBeenCalled();
  });

  it('login: isLocked or a future lockedUntil is 403 ACCOUNT_LOCKED; a past lockedUntil signs in', async () => {
    for (const locked of [{ isLocked: true }, { lockedUntil: new Date(NOW + 60_000) }]) {
      const { service, repo } = setup({
        findProfileByEmail: jest.fn().mockResolvedValue(profile(locked)),
      });
      await expect(service.login(login(), META)).rejects.toMatchObject({
        status: 403,
        response: { code: 'ACCOUNT_LOCKED' },
      });
      expect(repo.createSession).not.toHaveBeenCalled();
    }
    const { service, security } = setup({
      findProfileByEmail: jest.fn().mockResolvedValue(profile({ lockedUntil: new Date(NOW - 1) })),
    });
    const res = await service.login(login(), META);
    expect(res.user).toMatchObject({ id: 'p1', emailVerified: true, phoneVerified: false });
    expect(security.clearFailedAttempts).toHaveBeenCalled();
  });

  it('login: no phone on the account → access token carries no phone', async () => {
    const { service } = setup({
      findProfileByEmail: jest.fn().mockResolvedValue(profile({ phone: null })),
    });
    const auth = (service as unknown as { authService: { signAccessToken: jest.Mock } })
      .authService;
    await service.login(login(), META);
    expect(auth.signAccessToken).toHaveBeenCalledWith(
      expect.objectContaining({ phone: undefined }),
    );
  });

  describe('refreshSession', () => {
    it('no cookie → MISSING_REFRESH_TOKEN; unknown token → INVALID_REFRESH_TOKEN', async () => {
      const { service, repo } = setup({
        findSessionByTokenHash: jest.fn().mockResolvedValue(null),
      });
      await expect(service.refreshSession(null, META)).rejects.toMatchObject({
        response: { code: 'MISSING_REFRESH_TOKEN' },
      });
      await expect(service.refreshSession('raw', META)).rejects.toMatchObject({
        response: { code: 'INVALID_REFRESH_TOKEN' },
      });
      expect(repo.findSessionByTokenHash).toHaveBeenCalledWith('h(raw)', 'web');
      expect(repo.revokeSessionFamily).not.toHaveBeenCalled();
    });

    it('a revoked (not rotated) token also revokes the whole family', async () => {
      const { service, repo } = setup({
        findSessionByTokenHash: jest.fn().mockResolvedValue(session({ revokedAt: new Date(NOW) })),
      });
      await expect(service.refreshSession('raw', META)).rejects.toMatchObject({
        response: { code: 'SESSION_COMPROMISED' },
      });
      expect(repo.revokeSessionFamily).toHaveBeenCalledWith('f1', expect.any(Date));
    });

    it('an expired session is revoked by hash and refused, without touching the family', async () => {
      const { service, repo } = setup({
        findSessionByTokenHash: jest
          .fn()
          .mockResolvedValue(session({ expiresAt: new Date(NOW - 1) })),
      });
      await expect(service.refreshSession('raw', META)).rejects.toMatchObject({
        response: { code: 'SESSION_EXPIRED' },
      });
      expect(repo.revokeSessionByTokenHash).toHaveBeenCalledWith('h(raw)', 'web', expect.any(Date));
      expect(repo.revokeSessionFamily).not.toHaveBeenCalled();
    });

    it.each([
      ['deleted', null],
      ['unverified', profile({ emailVerifiedAt: null })],
      ['locked', profile({ isLocked: true })],
      ['temporarily locked', profile({ lockedUntil: new Date(NOW + 60_000) })],
    ])('a %s account revokes the family → ACCOUNT_UNAVAILABLE', async (_label, found) => {
      const { service, repo } = setup({ findProfileById: jest.fn().mockResolvedValue(found) });
      await expect(service.refreshSession('raw', META)).rejects.toMatchObject({
        response: { code: 'ACCOUNT_UNAVAILABLE' },
      });
      expect(repo.revokeSessionFamily).toHaveBeenCalledWith('f1', expect.any(Date));
      expect(repo.rotateSessionAtomic).not.toHaveBeenCalled();
    });

    it('losing a concurrent rotation race revokes the family and logs the reason', async () => {
      const { service, repo, security } = setup({
        rotateSessionAtomic: jest.fn().mockResolvedValue(null),
      });
      await expect(service.refreshSession('raw', META)).rejects.toMatchObject({
        response: { code: 'SESSION_COMPROMISED' },
      });
      expect(repo.revokeSessionFamily).toHaveBeenCalledWith('f1', expect.any(Date));
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          metadataJson: { familyId: 'f1', reason: 'concurrent_rotation_race' },
        }),
      );
    });

    it('rotates: child keeps family + rememberMe, parent hash recorded, audit on the child', async () => {
      const { service, repo, security } = setup({
        findSessionByTokenHash: jest.fn().mockResolvedValue(session({ rememberMe: true })),
      });
      const res = await service.refreshSession('raw', META);
      expect(res.authenticated).toBe(true);
      expect(repo.rotateSessionAtomic).toHaveBeenCalledWith(
        expect.objectContaining({
          currentSessionId: 's1',
          nextSession: expect.objectContaining({
            familyId: 'f1',
            tokenHash: 'next',
            parentTokenHash: 'th',
            rememberMe: true,
          }),
        }),
      );
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: 'refresh_rotated', sessionId: 's2' }),
      );
    });
  });

  it('logout: no cookie or an unknown/already revoked token still clears cookies, no audit', async () => {
    const { service, repo, security } = setup();
    for (const raw of [null, 'raw']) {
      const res = await service.logout(raw, META);
      expect(res.loggedOut).toBe(true);
      expect(res.cookies).toHaveLength(2);
    }
    expect(repo.revokeSessionByTokenHash).toHaveBeenCalledTimes(1);
    expect(security.recordAuditEvent).not.toHaveBeenCalled();
  });

  it('logout: a live token is revoked and audited against its own session', async () => {
    const { service, security } = setup({
      revokeSessionByTokenHash: jest.fn().mockResolvedValue(session({ id: 's9' })),
    });
    await service.logout('raw', META);
    expect(security.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'logout', userId: 'p1', sessionId: 's9' }),
    );
  });

  it('logoutAll: no session id on the user → audit with null session', async () => {
    const { service, security } = setup();
    await service.logoutAll({ id: 'p1', role: 'customer' } as never, META);
    expect(security.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: null, metadataJson: { revokedCount: 0 } }),
    );
  });

  describe('active profile gate (me / profile / orders)', () => {
    it.each([
      ['missing', null],
      ['revoked', session({ revokedAt: new Date(NOW) })],
      ['expired', session({ expiresAt: new Date(NOW - 1) })],
    ])('a %s session → SESSION_REVOKED, profile never read', async (_l, found) => {
      const { service, repo } = setup({ findSessionById: jest.fn().mockResolvedValue(found) });
      await expect(service.requireActiveProfileId(USER)).rejects.toMatchObject({
        response: { code: 'SESSION_REVOKED' },
      });
      expect(repo.findProfileById).not.toHaveBeenCalled();
    });

    it('a token without session id skips the session check', async () => {
      const { service, repo } = setup();
      await expect(
        service.requireActiveProfileId({ id: 'p1', role: 'customer' } as never),
      ).resolves.toBe('p1');
      expect(repo.findSessionById).not.toHaveBeenCalled();
    });

    it.each([
      ['deleted', null],
      ['unverified', profile({ emailVerifiedAt: null })],
      ['locked', profile({ isLocked: true })],
      ['temporarily locked', profile({ lockedUntil: new Date(NOW + 60_000) })],
    ])('a %s account → ACCOUNT_UNAVAILABLE', async (_l, found) => {
      const { service } = setup({ findProfileById: jest.fn().mockResolvedValue(found) });
      await expect(service.getCurrentCustomer(USER)).rejects.toMatchObject({
        response: { code: 'ACCOUNT_UNAVAILABLE' },
      });
    });
  });

  describe('updateProfile', () => {
    it('an invalid phone is 400 INVALID_PHONE, nothing written', async () => {
      const { service, repo } = setup();
      await expect(
        service.updateProfile(USER, { fullName: 'Rahim', phone: '12345' }, META),
      ).rejects.toMatchObject({ status: 400, response: { code: 'INVALID_PHONE' } });
      expect(repo.updateProfileDetails).not.toHaveBeenCalled();
    });

    it('same name (after trim) and same phone in another format → no write, no audit', async () => {
      const { service, repo, security } = setup();
      const res = await service.updateProfile(
        USER,
        { fullName: '  Rahim ', phone: '01712345678' },
        META,
      );
      expect(res.user.fullName).toBe('Rahim');
      expect(repo.updateProfileDetails).not.toHaveBeenCalled();
      expect(security.recordAuditEvent).not.toHaveBeenCalled();
    });

    it('a blank phone clears it without a phone-owner lookup; omitted phone keeps it', async () => {
      const updated = profile({ phone: null });
      const { service, repo } = setup({
        updateProfileDetails: jest.fn().mockResolvedValue(updated),
      });
      await service.updateProfile(USER, { fullName: 'Rahim', phone: '  ' }, META);
      expect(repo.findProfileByPhone).not.toHaveBeenCalled();
      expect(repo.updateProfileDetails).toHaveBeenCalledWith(
        expect.objectContaining({ phone: null, phoneChanged: true }),
      );

      await service.updateProfile(USER, { fullName: 'Karim' }, META);
      expect(repo.updateProfileDetails).toHaveBeenLastCalledWith(
        expect.objectContaining({ phone: '+8801712345678', phoneChanged: false }),
      );
    });

    it('re-saving a number the same account already owns is not a conflict', async () => {
      const { service, repo } = setup({
        findProfileById: jest.fn().mockResolvedValue(profile({ phone: null })),
        findProfileByPhone: jest.fn().mockResolvedValue(profile()),
        updateProfileDetails: jest.fn().mockResolvedValue(profile()),
      });
      await expect(
        service.updateProfile(USER, { fullName: 'Rahim', phone: '01712345678' }, META),
      ).resolves.toMatchObject({ user: { phone: '+8801712345678' } });
      expect(repo.updateProfileDetails).toHaveBeenCalled();
    });

    it('a unique violation (direct or as cause) during the write is 409 PHONE_IN_USE', async () => {
      for (const err of [
        { code: '23505' },
        Object.assign(new Error('x'), { cause: { code: '23505' } }),
      ]) {
        const { service } = setup({ updateProfileDetails: jest.fn().mockRejectedValue(err) });
        await expect(
          service.updateProfile(USER, { fullName: 'Rahim', phone: '01812345678' }, META),
        ).rejects.toMatchObject({ status: 409, response: { code: 'PHONE_IN_USE' } });
      }
    });

    it('any other write error passes through unchanged', async () => {
      const boom = new Error('db down');
      const { service } = setup({ updateProfileDetails: jest.fn().mockRejectedValue(boom) });
      await expect(service.updateProfile(USER, { fullName: 'Karim' }, META)).rejects.toBe(boom);
    });

    it('the profile vanishing during the write → 401 ACCOUNT_UNAVAILABLE, no audit', async () => {
      const { service, security } = setup({
        updateProfileDetails: jest.fn().mockResolvedValue(null),
      });
      await expect(service.updateProfile(USER, { fullName: 'Karim' }, META)).rejects.toMatchObject({
        status: 401,
        response: { code: 'ACCOUNT_UNAVAILABLE' },
      });
      expect(security.recordAuditEvent).not.toHaveBeenCalled();
    });
  });
});

/** Every db call builds a chain that records where/values/set and resolves to the next queued rows. */
const fakeDb = (...results: unknown[][]) => {
  const calls: Array<{
    op: string;
    sql?: string;
    params?: unknown[];
    values?: Record<string, unknown>;
    set?: Record<string, unknown>;
  }> = [];
  const make = (op: string) => () => {
    const call: (typeof calls)[number] = { op };
    calls.push(call);
    const chain: Record<string, unknown> = {
      then: (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
        Promise.resolve(results.shift() ?? []).then(ok, ko),
    };
    for (const m of ['from', 'limit', 'returning']) chain[m] = () => chain;
    chain.where = (cond: SQL) => {
      const q = dialect.sqlToQuery(cond);
      Object.assign(call, { sql: q.sql, params: q.params });
      return chain;
    };
    chain.values = (v: Record<string, unknown>) => ((call.values = v), chain);
    chain.set = (v: Record<string, unknown>) => ((call.set = v), chain);
    return chain;
  };
  const tx = { select: make('select'), insert: make('insert'), update: make('update') };
  Object.assign(db, tx, { transaction: (fn: (t: typeof tx) => unknown) => fn(tx) });
  return calls;
};

describe('DrizzleCustomerAuthRepository (no repo injected)', () => {
  const repo = (
    new CustomerAuthService({} as never, {} as never, {} as never, {} as never) as unknown as {
      repo: CustomerAuthRepositoryPort;
    }
  ).repo;
  const nextSession = {
    userId: 'p1',
    appScope: 'web' as const,
    familyId: 'f1',
    tokenHash: 'n',
    parentTokenHash: 'o',
    rememberMe: false,
    mfaVerified: false,
    expiresAt: new Date(NOW),
  };
  const now = new Date(NOW);

  beforeEach(() => jest.mocked(findCustomerIdByPhone).mockReset());

  it('finders return null when no row matches', async () => {
    fakeDb();
    await expect(repo.findProfileByEmail('a@b.co')).resolves.toBeNull();
    await expect(repo.findProfileByPhone('+8801712345678')).resolves.toBeNull();
    await expect(repo.findSessionByTokenHash('t', 'web')).resolves.toBeNull();
    await expect(repo.findSessionById('s', 'web')).resolves.toBeNull();
    await expect(repo.revokeSessionByTokenHash('t', 'web', now)).resolves.toBeNull();
  });

  it('createCustomerProfile links an existing COD customer and claims it only when unclaimed', async () => {
    jest.mocked(findCustomerIdByPhone).mockResolvedValue('c1');
    let calls = fakeDb([{ id: 'c1', authUserId: null, email: null }], [], [{ id: 'p1' }]);
    const input = { email: 'a@b.co', phone: '+8801712345678', passwordHash: 'h', fullName: 'R' };
    await repo.createCustomerProfile(input);
    expect(calls.map((c) => c.op)).toEqual(['select', 'update', 'insert']);
    expect(calls[1]?.set).toMatchObject({ email: 'a@b.co' });
    expect(calls[2]?.values).toMatchObject({
      customerId: 'c1',
      authUserId: calls[1]?.set?.authUserId,
    });

    calls = fakeDb([{ id: 'c1', authUserId: 'other', email: 'old@b.co' }], [{ id: 'p1' }]);
    await repo.createCustomerProfile(input);
    expect(calls.map((c) => c.op)).toEqual(['select', 'insert']);
    expect(calls[1]?.values).toMatchObject({ customerId: 'c1' });
  });

  it('createCustomerProfile: no phone or no matching customer → unlinked; no row back → throws', async () => {
    let calls = fakeDb([{ id: 'p1' }]);
    await repo.createCustomerProfile({
      email: 'a@b.co',
      phone: null,
      passwordHash: 'h',
      fullName: 'R',
    });
    expect(findCustomerIdByPhone).not.toHaveBeenCalled();
    expect(calls[0]?.values).toMatchObject({ customerId: null, phone: null });

    jest.mocked(findCustomerIdByPhone).mockResolvedValue(null);
    calls = fakeDb([]);
    await expect(
      repo.createCustomerProfile({
        email: 'a@b.co',
        phone: '+8801712345678',
        passwordHash: 'h',
        fullName: 'R',
      }),
    ).rejects.toThrow('Failed to insert customer profile');
    expect(calls.map((c) => c.op)).toEqual(['insert']);
  });

  it('markEmailVerified: missing → null, already verified → unchanged, else stamps it', async () => {
    fakeDb([]);
    await expect(repo.markEmailVerified('p1', now)).resolves.toBeNull();

    let calls = fakeDb([profile()]);
    await repo.markEmailVerified('p1', now);
    expect(calls.map((c) => c.op)).toEqual(['select']);

    calls = fakeDb([profile({ emailVerifiedAt: null })], [profile()]);
    await repo.markEmailVerified('p1', now);
    expect(calls[1]?.set).toEqual({ emailVerifiedAt: now, updatedAt: now });
  });

  it('createSession nulls optional fields and throws when no row comes back', async () => {
    const calls = fakeDb([session()], []);
    const { parentTokenHash: _drop, ...input } = nextSession;
    await repo.createSession(input);
    expect(calls[0]?.values).toMatchObject({
      parentSessionId: null,
      parentTokenHash: null,
      ipAddress: null,
      userAgent: null,
    });
    await expect(repo.createSession(input)).rejects.toThrow('Failed to insert web auth session');
  });

  it('rotateSessionAtomic: only a live, unrotated parent is marked; lost race → null, no insert', async () => {
    let calls = fakeDb([]);
    await expect(
      repo.rotateSessionAtomic({ currentSessionId: 's1', now, nextSession }),
    ).resolves.toBeNull();
    expect(calls.map((c) => c.op)).toEqual(['update']);
    expect(calls[0]?.sql).toMatch(/"rotated_at" is null.*"revoked_at" is null.*"expires_at" > \$/);

    calls = fakeDb([{ id: 's1' }], [session({ id: 's2' })]);
    await expect(
      repo.rotateSessionAtomic({ currentSessionId: 's1', now, nextSession }),
    ).resolves.toMatchObject({ id: 's2' });
    expect(calls[1]?.values).toMatchObject({
      parentSessionId: 's1',
      ipAddress: null,
      userAgent: null,
    });
  });

  it('revokeSessionFamily / revokeAllUserSessions only touch unrevoked rows and count them', async () => {
    let calls = fakeDb([{ id: 'a' }, { id: 'b' }]);
    await expect(repo.revokeSessionFamily('f1', now)).resolves.toBe(2);
    expect(calls[0]?.sql).toMatch(/"family_id" = \$1 and "auth_sessions"\."revoked_at" is null/);

    calls = fakeDb([]);
    await expect(repo.revokeAllUserSessions('p1', 'web', now)).resolves.toBe(0);
    expect(calls[0]?.params).toEqual(['p1', 'web']);
  });

  describe('updateProfileDetails', () => {
    const params = {
      userId: 'p1',
      fullName: 'K',
      phone: '+8801812345678',
      phoneChanged: true,
      now,
    };

    it('a new phone resets phone verification; vanished profile → null', async () => {
      const calls = fakeDb([]);
      await expect(repo.updateProfileDetails(params)).resolves.toBeNull();
      expect(calls[0]?.set).toMatchObject({ phone: params.phone, phoneVerifiedAt: null });
      expect(calls).toHaveLength(1);
    });

    it('name only: phone untouched, linked customer renamed', async () => {
      const calls = fakeDb([profile({ customerId: 'c1' })], []);
      await repo.updateProfileDetails({ ...params, phoneChanged: false });
      expect(calls[0]?.set).not.toHaveProperty('phone');
      expect(calls[1]?.set).toEqual({ fullName: 'K', updatedAt: now });
      expect(addCustomerPhone).not.toHaveBeenCalled();
    });

    it('new number becomes primary on the linked customer unless another customer owns it', async () => {
      for (const [owner, added] of [
        [null, true],
        ['c1', true],
        ['c2', false],
      ] as const) {
        jest.mocked(addCustomerPhone).mockClear();
        jest.mocked(findCustomerIdByPhone).mockResolvedValue(owner);
        fakeDb([profile({ customerId: 'c1' })], []);
        await repo.updateProfileDetails(params);
        expect(jest.mocked(addCustomerPhone).mock.calls).toEqual(
          added ? [[expect.anything(), 'c1', { phone: params.phone, isPrimary: true }]] : [],
        );
      }
    });

    it('cleared phone or no linked customer: no phone-owner lookup', async () => {
      fakeDb([profile({ customerId: 'c1' })], []);
      await repo.updateProfileDetails({ ...params, phone: null });
      fakeDb([profile()]);
      await repo.updateProfileDetails(params);
      expect(findCustomerIdByPhone).not.toHaveBeenCalled();
    });
  });
});
