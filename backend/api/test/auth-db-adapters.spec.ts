import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { db } from '../src/database';
import { AuthSecurityService } from '../src/modules/auth/auth-security.service';
import type { AuthMailerService } from '../src/modules/auth/auth-mailer.service';
import {
  PasswordRecoveryService,
  type PasswordRecoveryRepositoryPort,
} from '../src/modules/auth/password-recovery.service';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';

jest.mock('../src/database', () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    transaction: jest.fn(),
  },
}));

const dialect = new PgDialect();
const render = (fragment: unknown) => dialect.sqlToQuery(fragment as SQL);

interface Call {
  op: string;
  where?: { sql: string; params: unknown[] };
  values?: Record<string, unknown>;
  set?: Record<string, unknown>;
}

/** Every db call builds a chain that records where/values/set and resolves to the next queued rows. */
const fakeDb = (...results: unknown[][]) => {
  const calls: Call[] = [];
  const make = (op: string) => () => {
    const call: Call = { op };
    calls.push(call);
    const chain: Record<string, unknown> = {
      then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve(results.shift() ?? []).then(resolve, reject),
    };
    for (const m of ['from', 'limit', 'returning']) chain[m] = () => chain;
    chain.where = (cond: unknown) => ((call.where = render(cond)), chain);
    chain.values = (v: Record<string, unknown>) => ((call.values = v), chain);
    chain.set = (v: Record<string, unknown>) => ((call.set = v), chain);
    return chain;
  };
  const tx = {
    select: make('select'),
    insert: make('insert'),
    update: make('update'),
    delete: make('delete'),
  };
  Object.assign(db, tx, {
    transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
  });
  return calls;
};

const NOW = new Date('2026-12-16T10:00:00.000Z');

describe('AuthSecurityService Drizzle adapter (no store injected)', () => {
  const service = new AuthSecurityService();

  it('insertToken stores null metadata by default and throws when no row comes back', async () => {
    const calls = fakeDb([{ id: 't1', expiresAt: NOW }], []);
    await service.issueToken({ userId: 'u', appScope: 'web', purpose: 'email_verify', now: NOW });
    expect(calls[0]?.values).toMatchObject({ metadataJson: null, singleUse: true });

    await expect(
      service.issueToken({ userId: 'u', appScope: 'web', purpose: 'email_verify', now: NOW }),
    ).rejects.toThrow('Failed to persist auth token');
  });

  it('consumeUnusedTokenAtomic matches hash, app, purpose, unused and unexpired; null when no row', async () => {
    const calls = fakeDb([]);
    const res = await service.consumeSingleUseToken({
      rawToken: 'x'.repeat(24),
      appScope: 'admin',
      purpose: 'password_reset',
      now: NOW,
    });
    expect(res).toBeNull();
    expect(calls[0]?.op).toBe('update');
    expect(calls[0]?.set).toEqual({ usedAt: NOW });
    expect(calls[0]?.where?.sql).toMatch(/"used_at" is null/);
    expect(calls[0]?.where?.sql).toMatch(/"expires_at" > \$\d/);
    expect(calls[0]?.where?.params).toEqual(
      expect.arrayContaining([service.hashSha256('x'.repeat(24)), 'admin', 'password_reset']),
    );
  });

  it('findAttemptsForKeys looks up the IP bucket only without an identifier, else IP or identifier', async () => {
    let calls = fakeDb([]);
    await service.assertNotLockedOut({ scope: 'web_login', ipAddress: '1.2.3.4', now: NOW });
    expect(calls[0]?.where?.sql).not.toMatch(/ or /);
    expect(calls[0]?.where?.sql).toMatch(/"identifier_hash" is null/);

    calls = fakeDb([]);
    await service.assertNotLockedOut({
      scope: 'web_login',
      ipAddress: '1.2.3.4',
      identifier: 'a@b.c',
      now: NOW,
    });
    expect(calls[0]?.where?.sql).toMatch(/ or /);
    expect(calls[0]?.where?.params).toEqual(
      expect.arrayContaining(['1.2.3.4', service.hashIdentifier('a@b.c')]),
    );
  });

  it('recordFailedAttempt finds, inserts new buckets, and updates an existing one', async () => {
    const bucket = (id: string, identifierHash: string | null) => ({
      id,
      scope: 'web_login',
      identifierHash,
      ipAddress: '1.2.3.4',
      failedCount: 1,
      lockedUntil: null,
      windowStartedAt: NOW,
      updatedAt: NOW,
    });
    const idHash = service.hashIdentifier('a@b.c');
    // IP: none found → insert. Identifier: found → update returns the row.
    const calls = fakeDb(
      [],
      [bucket('ip', null)],
      [{ ...bucket('id', idHash), failedCount: 1 }],
      [{ ...bucket('id', idHash), failedCount: 2 }],
    );
    const res = await service.recordFailedAttempt({
      scope: 'web_login',
      appScope: 'web',
      ipAddress: '1.2.3.4',
      identifier: 'a@b.c',
      now: NOW,
    });
    expect(res.failedCount).toBe(2);
    expect(calls.map((c) => c.op)).toEqual(['select', 'insert', 'select', 'update']);
    // IP bucket lookup filters on ip with a null identifier; identifier lookup ignores the ip
    expect(calls[0]?.where?.sql).toMatch(/"identifier_hash" is null/);
    expect(calls[0]?.where?.params).toContain('1.2.3.4');
    expect(calls[2]?.where?.params).toEqual(['web_login', idHash]);
    expect(calls[3]?.set).toMatchObject({ failedCount: 2, ipAddress: '1.2.3.4' });
  });

  it('upsertAttemptBucket inserts when the update finds nothing, and throws when the insert returns nothing', async () => {
    const existing = {
      id: 'gone',
      scope: 'register',
      identifierHash: null,
      ipAddress: '1.2.3.4',
      failedCount: 1,
      lockedUntil: null,
      windowStartedAt: NOW,
      updatedAt: NOW,
    };
    let calls = fakeDb([existing], [], [{ ...existing, id: 'new', failedCount: 2 }]);
    const res = await service.recordFailedAttempt({
      scope: 'register',
      appScope: 'web',
      ipAddress: '1.2.3.4',
      now: NOW,
    });
    expect(res.failedCount).toBe(2);
    expect(calls.map((c) => c.op)).toEqual(['select', 'update', 'insert']);

    calls = fakeDb([], []);
    await expect(
      service.recordFailedAttempt({
        scope: 'register',
        appScope: 'web',
        ipAddress: '1.2.3.4',
        now: NOW,
      }),
    ).rejects.toThrow('Failed to persist auth attempt bucket');
  });

  it('deleteAttemptBuckets deletes the IP bucket only, or IP and identifier buckets', async () => {
    let calls = fakeDb([]);
    await service.clearFailedAttempts({ scope: 'admin_login', ipAddress: '1.2.3.4' });
    expect(calls[0]?.op).toBe('delete');
    expect(calls[0]?.where?.sql).not.toMatch(/ or /);

    calls = fakeDb([]);
    await service.clearFailedAttempts({
      scope: 'admin_login',
      ipAddress: '1.2.3.4',
      identifier: 'a@b.c',
    });
    expect(calls[0]?.where?.sql).toMatch(/ or /);
    expect(calls[0]?.where?.params).toContain(service.hashIdentifier('a@b.c'));
  });

  it('insertAuditLog writes nulls for missing fields and keeps given ones', async () => {
    let calls = fakeDb([]);
    await service.recordAuditEvent({ appScope: 'web', eventType: 'logout' });
    expect(calls[0]?.values).toEqual({
      userId: null,
      sessionId: null,
      appScope: 'web',
      eventType: 'logout',
      ipAddress: null,
      userAgent: null,
      metadataJson: null,
    });

    calls = fakeDb([]);
    await service.recordAuditEvent({
      userId: 'u',
      sessionId: 's',
      appScope: 'admin',
      eventType: 'login_success',
      ipAddress: '1.2.3.4',
      userAgent: 'UA',
      metadataJson: { a: 1 },
    });
    expect(calls[0]?.values).toMatchObject({
      sessionId: 's',
      userAgent: 'UA',
      metadataJson: { a: 1 },
    });
  });
});

describe('PasswordRecoveryService Drizzle repository (no repo injected)', () => {
  const security = new AuthSecurityService({} as never);
  const service = new PasswordRecoveryService(
    security,
    {} as AuthMailerService,
    {} as AntiFraudService,
  );
  const reset = (appScope: 'web' | 'admin') => {
    jest.spyOn(security, 'consumeSingleUseToken').mockResolvedValue({ userId: 'u1' } as never);
    jest.spyOn(security, 'hashPassword').mockResolvedValue('scrypt$new');
    jest.spyOn(security, 'recordAuditEvent').mockResolvedValue();
    return service.resetPassword({ token: 't', password: 'p' } as never, appScope, {
      ipAddress: '1.2.3.4',
      userAgent: 'UA',
    });
  };

  afterEach(() => jest.restoreAllMocks());

  it('customer reset: missing profile → invalid link, nothing written', async () => {
    const calls = fakeDb([]);
    await expect(reset('web')).rejects.toThrow(BadRequestException);
    expect(calls.map((c) => c.op)).toEqual(['select']);
  });

  it('customer reset: keeps an existing verified date, sets it when missing, revokes web sessions', async () => {
    const verified = new Date('2026-01-01');
    let calls = fakeDb([{ id: 'u1', emailVerifiedAt: verified }], [], [{ id: 's1' }, { id: 's2' }]);
    await reset('web');
    expect(calls[1]?.set).toMatchObject({ passwordHash: 'scrypt$new', emailVerifiedAt: verified });
    expect(calls[2]?.where?.params).toEqual(['u1', 'web']);
    expect(calls[2]?.where?.sql).toMatch(/"revoked_at" is null/);
    expect(security.recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ metadataJson: { revokedSessionsCount: 2 } }),
    );

    calls = fakeDb([{ id: 'u1', emailVerifiedAt: null }], [], []);
    await reset('web');
    expect((calls[1]?.set?.emailVerifiedAt as Date).getTime()).toBeGreaterThan(verified.getTime());
  });

  it('admin reset: only an active admin is updated; inactive/missing → invalid link', async () => {
    let calls = fakeDb([]);
    await expect(reset('admin')).rejects.toThrow(BadRequestException);
    expect(calls[0]?.where?.params).toEqual(['u1', true]);
    expect(calls).toHaveLength(1);

    calls = fakeDb([{ id: 'u1' }], [], [{ id: 's1' }]);
    await reset('admin');
    expect(calls[1]?.set).toMatchObject({ passwordHash: 'scrypt$new' });
    expect(calls[2]?.where?.params).toEqual(['u1', 'admin']);
  });

  it('finds customers and admins by email, null when none', async () => {
    const turnstile = { verifyTurnstileToken: jest.fn().mockResolvedValue(true) };
    const svc = new PasswordRecoveryService(
      security,
      {} as AuthMailerService,
      turnstile as unknown as AntiFraudService,
    );
    jest.spyOn(security, 'assertNotLockedOut').mockResolvedValue();
    jest.spyOn(security, 'recordFailedAttempt').mockResolvedValue({} as never);
    jest.spyOn(security, 'equalizeDummyPasswordVerify').mockResolvedValue();

    const calls = fakeDb([]);
    await expect(
      svc.requestPasswordReset({ email: 'Boss@X.com' } as never, 'admin', { ipAddress: '1.1.1.1' }),
    ).resolves.toEqual({ message: expect.any(String) });
    expect(calls[0]?.where?.params).toEqual(['boss@x.com']);
    // Missing turnstile token is sent as an empty string, never undefined
    expect(turnstile.verifyTurnstileToken).toHaveBeenCalledWith('', '1.1.1.1');

    fakeDb([]);
    await expect(
      svc.requestPasswordReset({ email: 'nobody@x.com' } as never, 'web', { ipAddress: '1.1.1.1' }),
    ).rejects.toMatchObject({ response: { code: 'ACCOUNT_NOT_FOUND' } });
  });
});

describe('PasswordRecoveryService branches', () => {
  const meta = { ipAddress: '1.1.1.1', userAgent: 'UA' };
  const future = new Date(Date.now() + 60_000);
  const past = new Date(Date.now() - 60_000);
  const envBefore = {
    ADMIN_URL: process.env.ADMIN_URL,
    STOREFRONT_URL: process.env.STOREFRONT_URL,
  };

  const setup = (
    repo: Partial<PasswordRecoveryRepositoryPort>,
    config?: Record<string, string>,
  ) => {
    const security = new AuthSecurityService({} as never);
    jest.spyOn(security, 'assertNotLockedOut').mockResolvedValue();
    jest.spyOn(security, 'recordFailedAttempt').mockResolvedValue({} as never);
    jest.spyOn(security, 'equalizeDummyPasswordVerify').mockResolvedValue();
    jest.spyOn(security, 'recordAuditEvent').mockResolvedValue();
    jest
      .spyOn(security, 'issueToken')
      .mockResolvedValue({ id: 't', rawToken: 'a b', tokenHash: 'h', expiresAt: future });
    const mailer = { sendPasswordReset: jest.fn().mockResolvedValue(undefined) };
    const antiFraud = { verifyTurnstileToken: jest.fn().mockResolvedValue(true) };
    const configService = config
      ? ({ get: (k: string) => config[k] } as unknown as ConfigService)
      : undefined;
    const service = new PasswordRecoveryService(
      security,
      mailer as unknown as AuthMailerService,
      antiFraud as unknown as AntiFraudService,
      configService,
      repo as PasswordRecoveryRepositoryPort,
    );
    return { service, security, mailer, antiFraud };
  };
  const customer = (over: Record<string, unknown> = {}) => ({
    id: 'c1',
    email: 'c@x.com',
    fullName: 'C',
    isLocked: false,
    lockedUntil: null,
    ...over,
  });
  const admin = (over: Record<string, unknown> = {}) => ({
    id: 'a1',
    email: 'a@x.com',
    fullName: 'A',
    isActive: true,
    isLocked: false,
    lockedUntil: null,
    ...over,
  });

  afterEach(() => {
    jest.restoreAllMocks();
    for (const [k, v] of Object.entries(envBefore)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('turnstile failure → 403 before any attempt is counted', async () => {
    const { service, security, antiFraud } = setup({});
    antiFraud.verifyTurnstileToken.mockResolvedValue(false);
    await expect(
      service.requestPasswordReset({ email: 'c@x.com', turnstileToken: 'tok' }, 'web', meta),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(security.recordFailedAttempt).not.toHaveBeenCalled();
  });

  it('storefront: a customer locked until later gets ACCOUNT_LOCKED; an expired lock gets the email', async () => {
    const findCustomerByEmail = jest.fn().mockResolvedValue(customer({ lockedUntil: future }));
    const { service, mailer } = setup({ findCustomerByEmail });
    await expect(
      service.requestPasswordReset({ email: 'c@x.com' }, 'web', meta),
    ).rejects.toMatchObject({ response: { code: 'ACCOUNT_LOCKED' } });
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();

    findCustomerByEmail.mockResolvedValue(customer({ lockedUntil: past }));
    await service.requestPasswordReset({ email: 'c@x.com' }, 'web', meta);
    expect(mailer.sendPasswordReset).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['inactive', admin({ isActive: false })],
    ['locked', admin({ isLocked: true })],
    ['locked until later', admin({ lockedUntil: future })],
  ])('admin %s: uniform message, no email, timing equalized', async (_label, row) => {
    const { service, mailer, security } = setup({ findAdminByEmail: async () => row as never });
    await expect(
      service.requestPasswordReset({ email: 'a@x.com' }, 'admin', meta),
    ).resolves.toEqual({ message: expect.stringContaining('If an account exists') });
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
    expect(security.equalizeDummyPasswordVerify).toHaveBeenCalled();
  });

  it('admin with an expired lock gets the email at ADMIN_URL from config, trailing slashes trimmed', async () => {
    const { service, mailer } = setup(
      { findAdminByEmail: async () => admin({ lockedUntil: past }) as never },
      { ADMIN_URL: 'https://admin.example//' },
    );
    await service.requestPasswordReset({ email: 'a@x.com' }, 'admin', meta);
    expect(mailer.sendPasswordReset).toHaveBeenCalledWith(
      expect.objectContaining({
        resetUrl: 'https://admin.example/reset-password?token=a%20b',
        appScope: 'admin',
      }),
    );
  });

  it('reset links fall back to env, then localhost, for each app', async () => {
    const urlFor = async (appScope: 'web' | 'admin') => {
      const { service, mailer } = setup({
        findAdminByEmail: async () => admin() as never,
        findCustomerByEmail: async () => customer() as never,
      });
      await service.requestPasswordReset({ email: 'x@x.com' }, appScope, meta);
      return (mailer.sendPasswordReset.mock.calls[0]?.[0] as { resetUrl: string }).resetUrl;
    };
    process.env.ADMIN_URL = 'https://env-admin.example/';
    process.env.STOREFRONT_URL = 'https://env-shop.example';
    expect(await urlFor('admin')).toMatch(/^https:\/\/env-admin\.example\/reset-password/);
    expect(await urlFor('web')).toMatch(/^https:\/\/env-shop\.example\/reset-password/);
    delete process.env.ADMIN_URL;
    delete process.env.STOREFRONT_URL;
    expect(await urlFor('admin')).toMatch(/^http:\/\/localhost:3001\/reset-password/);
    expect(await urlFor('web')).toMatch(/^http:\/\/localhost:3000\/reset-password/);
  });

  it('reset with a valid token whose account is gone → invalid link, no audit', async () => {
    const { service, security } = setup({
      updateCustomerPasswordAndRevokeSessions: async () => ({
        updated: false,
        revokedSessionsCount: 0,
      }),
    });
    jest.spyOn(security, 'consumeSingleUseToken').mockResolvedValue({ userId: 'c1' } as never);
    jest.spyOn(security, 'hashPassword').mockResolvedValue('h');
    await expect(
      service.resetPassword({ token: 't', password: 'p' } as never, 'web', meta),
    ).rejects.toMatchObject({ response: { code: 'INVALID_OR_EXPIRED_TOKEN' } });
    expect(security.recordAuditEvent).not.toHaveBeenCalled();
  });
});
