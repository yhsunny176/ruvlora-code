import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { ConfigService } from '@nestjs/config';
import { db } from '../src/database';
import type { AuthService } from '../src/modules/auth/auth.service';
import type { AuthSecurityService } from '../src/modules/auth/auth-security.service';
import {
  AdminAuthService,
  type AdminAuthRepositoryPort,
} from '../src/modules/auth/admin-auth.service';
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateTotpCode,
  generateTotpSecret,
} from '../src/modules/auth/totp.util';
import type { AntiFraudService } from '../src/modules/orders/anti-fraud.service';
import type { AdminUser, AuthSession, AuthToken } from '../src/database/schema';

jest.mock('../src/database', () => ({
  db: { select: jest.fn(), insert: jest.fn(), update: jest.fn(), transaction: jest.fn() },
}));

const dialect = new PgDialect();
const NOW = Date.now();
const KEY = 'k'.repeat(40);
const META = { ipAddress: '1.2.3.4', userAgent: 'jest' };
const USER = { id: 'a1', role: 'owner', sessionId: 's1', aal: 'aal2' } as never;
const TOKEN = 'c'.repeat(20);
const WRONG_CODE = 'abcdef';

const admin = (over: Partial<AdminUser> = {}): AdminUser => ({
  id: 'a1',
  email: 'owner@ruvlora.test',
  passwordHash: 'hash',
  fullName: 'Owner',
  role: 'owner',
  totpSecretEncrypted: null,
  mfaEnrolledAt: new Date(NOW - 1000),
  mfaEnabled: true,
  isActive: true,
  isLocked: false,
  lockedUntil: null,
  createdAt: new Date(NOW),
  updatedAt: new Date(NOW),
  ...over,
});

const session = (over: Partial<AuthSession> = {}): AuthSession =>
  ({
    id: 's1',
    userId: 'a1',
    appScope: 'admin',
    familyId: 'f1',
    tokenHash: 'th',
    rememberMe: false,
    mfaVerified: true,
    rotatedAt: null,
    revokedAt: null,
    expiresAt: new Date(NOW + 60_000),
    ...over,
  }) as AuthSession;

const challenge = (meta: Record<string, unknown> | null = null): AuthToken =>
  ({ id: 'ch1', userId: 'a1', metadataJson: meta }) as AuthToken;

const setup = (
  repoOver: Partial<AdminAuthRepositoryPort> = {},
  config: Record<string, string> = { AUTH_TOTP_ENCRYPTION_KEY: KEY },
) => {
  const repo = {
    findAdminByEmail: jest.fn().mockResolvedValue(admin({ mfaEnabled: false })),
    findAdminById: jest.fn().mockResolvedValue(admin()),
    createBootstrapOwnerIfMissing: jest.fn(),
    findActiveMfaChallenge: jest.fn().mockResolvedValue(challenge()),
    updateMfaChallengeMetadata: jest.fn(),
    saveInitialTotpEnrollment: jest.fn().mockResolvedValue(admin()),
    createSession: jest.fn().mockResolvedValue(session()),
    findSessionByTokenHash: jest.fn().mockResolvedValue(session()),
    findSessionById: jest.fn().mockResolvedValue(session()),
    rotateSessionAtomic: jest.fn().mockResolvedValue(session({ id: 's2' })),
    revokeSessionByTokenHash: jest.fn().mockResolvedValue(null),
    revokeSessionFamily: jest.fn().mockResolvedValue(1),
    revokeAllAdminSessions: jest.fn().mockResolvedValue(2),
    disableMfa: jest.fn().mockResolvedValue(admin({ mfaEnabled: false })),
    savePendingTotpSecret: jest.fn().mockResolvedValue(true),
    enableMfa: jest.fn().mockResolvedValue(admin()),
    markSessionMfaVerified: jest.fn(),
    createTrustedDevice: jest.fn(),
    useTrustedDevice: jest.fn().mockResolvedValue(false),
    revokeTrustedDevices: jest.fn().mockResolvedValue(0),
    countActiveTrustedDevices: jest.fn().mockResolvedValue(3),
    ...repoOver,
  } as unknown as jest.Mocked<AdminAuthRepositoryPort>;
  const security = {
    assertNotLockedOut: jest.fn(),
    recordFailedAttempt: jest.fn().mockResolvedValue({ failedCount: 1 }),
    clearFailedAttempts: jest.fn(),
    recordAuditEvent: jest.fn(),
    equalizeDummyPasswordVerify: jest.fn(),
    verifyPassword: jest.fn().mockResolvedValue(true),
    hashPassword: jest.fn().mockResolvedValue('bootstrap-hash'),
    consumeSingleUseToken: jest.fn().mockResolvedValue({ id: 'ch1' }),
    issueToken: jest.fn().mockResolvedValue({ rawToken: 'challenge-raw' }),
    hashSha256: (v: string) => `h(${v})`,
    generateOpaqueToken: jest.fn().mockReturnValue({ rawToken: 'raw', tokenHash: 'next' }),
  };
  const auth = { signAccessToken: jest.fn().mockResolvedValue('jwt') };
  const antiFraud = { verifyTurnstileToken: jest.fn().mockResolvedValue(true) };
  const configService = { get: (k: string) => config[k] } as unknown as ConfigService;
  const service = new AdminAuthService(
    auth as unknown as AuthService,
    security as unknown as AuthSecurityService,
    antiFraud as unknown as AntiFraudService,
    configService,
    repo,
  );
  return { service, repo, security, auth, antiFraud };
};

const login = (email = 'Owner@Ruvlora.test ') => ({
  email,
  password: 'pw',
  rememberMe: false,
  turnstileToken: 't',
});

/** Runs fn with env vars set, restoring them after. */
async function withEnv<T>(vars: Record<string, string | undefined>, fn: () => Promise<T>) {
  const saved = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  for (const [k, v] of Object.entries(vars)) if (v === undefined) delete process.env[k];
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe('AdminAuthService edge cases', () => {
  describe('TOTP encryption key', () => {
    const keyless = { AUTH_TOTP_ENCRYPTION_KEY: undefined, AUTH_JWT_SECRET: undefined };

    it('production without a 32+ char key → 500 before any secret is stored', async () => {
      const { service, repo } = setup(
        { findAdminById: jest.fn().mockResolvedValue(admin({ mfaEnabled: false })) },
        {},
      );
      await withEnv({ ...keyless, NODE_ENV: 'production' }, async () => {
        await expect(service.setupMfa(USER)).rejects.toMatchObject({ status: 500 });
      });
      expect(repo.savePendingTotpSecret).not.toHaveBeenCalled();
    });

    it('outside production a short or missing key still works (short key used, else dev fallback)', async () => {
      for (const config of [{ AUTH_JWT_SECRET: 'short' }, {}]) {
        const { service, repo } = setup(
          { findAdminById: jest.fn().mockResolvedValue(admin({ mfaEnabled: false })) },
          config,
        );
        const setupPayload = await withEnv({ ...keyless, NODE_ENV: 'test' }, () =>
          service.setupMfa(USER),
        );
        const stored = repo.savePendingTotpSecret.mock.calls[0]?.[0].totpSecretEncrypted ?? '';
        const key =
          config.AUTH_JWT_SECRET ?? 'ruvlora_dev_only_totp_encryption_key_do_not_use_in_production';
        expect(decryptTotpSecret(stored, key)).toBe(setupPayload.secret);
      }
    });
  });

  describe('login', () => {
    it('turnstile failure → 403 before any account lookup', async () => {
      const { service, repo, antiFraud } = setup();
      antiFraud.verifyTurnstileToken.mockResolvedValue(false);
      await expect(
        service.login({ ...login(), turnstileToken: undefined }, META),
      ).rejects.toMatchObject({
        response: { code: 'TURNSTILE_FAILED' },
      });
      expect(antiFraud.verifyTurnstileToken).toHaveBeenCalledWith('', META.ipAddress);
      expect(repo.findAdminByEmail).not.toHaveBeenCalled();
    });

    it.each([
      ['unknown', null],
      ['inactive', admin({ isActive: false })],
    ])('%s admin → dummy hash, failed attempt, audit, uniform 401', async (_l, found) => {
      const { service, security } = setup({ findAdminByEmail: jest.fn().mockResolvedValue(found) });
      await expect(service.login(login(), META)).rejects.toMatchObject({
        response: { code: 'INVALID_CREDENTIALS' },
      });
      expect(security.equalizeDummyPasswordVerify).toHaveBeenCalledWith('pw');
      expect(security.verifyPassword).not.toHaveBeenCalled();
      expect(security.recordFailedAttempt).toHaveBeenCalledWith(
        expect.objectContaining({ identifier: 'owner@ruvlora.test' }),
      );
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ metadataJson: { reason: 'unknown_or_inactive_admin' } }),
      );
    });

    it('wrong password → failed attempt tied to the admin, same 401, nothing cleared', async () => {
      const { service, security } = setup();
      security.verifyPassword.mockResolvedValue(false);
      await expect(service.login(login(), META)).rejects.toMatchObject({
        response: { code: 'INVALID_CREDENTIALS' },
      });
      expect(security.recordFailedAttempt).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'a1' }),
      );
      expect(security.clearFailedAttempts).not.toHaveBeenCalled();
    });

    it.each([
      ['locked flag', { isLocked: true }],
      ['lock still running', { lockedUntil: new Date(NOW + 60_000) }],
    ])('%s → 403 ACCOUNT_LOCKED after the password check', async (_l, over) => {
      const { service, security } = setup({
        findAdminByEmail: jest.fn().mockResolvedValue(admin({ mfaEnabled: false, ...over })),
      });
      await expect(service.login(login(), META)).rejects.toMatchObject({
        response: { code: 'ACCOUNT_LOCKED' },
      });
      expect(security.clearFailedAttempts).not.toHaveBeenCalled();
    });

    it('an expired lock no longer blocks', async () => {
      const { service } = setup({
        findAdminByEmail: jest
          .fn()
          .mockResolvedValue(admin({ mfaEnabled: false, lockedUntil: new Date(NOW - 1000) })),
      });
      await expect(service.login(login(), META)).resolves.toMatchObject({ mfaRequired: false });
    });

    it('a role outside owner/manager/staff → 403', async () => {
      const { service } = setup({
        findAdminByEmail: jest
          .fn()
          .mockResolvedValue(admin({ mfaEnabled: false, role: 'customer' as never })),
      });
      await expect(service.login(login(), META)).rejects.toMatchObject({
        response: { code: 'INSUFFICIENT_ROLE' },
      });
    });

    it('two-factor on, unknown remembered device → challenge; not enrolled yet → no device check', async () => {
      const { service, repo } = setup({ findAdminByEmail: jest.fn().mockResolvedValue(admin()) });
      await expect(service.login(login(), META, ' dev ')).resolves.toMatchObject({
        mfaRequired: true,
        enrollmentRequired: false,
      });
      expect(repo.useTrustedDevice).toHaveBeenCalledWith(
        expect.objectContaining({ tokenHash: 'h(dev)' }),
      );
      expect(repo.createSession).not.toHaveBeenCalled();

      repo.findAdminByEmail.mockResolvedValue(admin({ mfaEnrolledAt: null }));
      repo.useTrustedDevice.mockClear();
      await expect(service.login(login(), META, 'dev')).resolves.toMatchObject({
        enrollmentRequired: true,
      });
      expect(repo.useTrustedDevice).not.toHaveBeenCalled();
    });

    describe('bootstrap owner', () => {
      const env = {
        ADMIN_BOOTSTRAP_EMAIL: ' OWNER@ruvlora.test ',
        ADMIN_BOOTSTRAP_PASSWORD: 'boot',
      };

      it('creates the owner only for the configured email when it does not exist yet', async () => {
        const { service, repo, security } = setup({}, { AUTH_TOTP_ENCRYPTION_KEY: KEY, ...env });
        repo.findAdminByEmail.mockResolvedValueOnce(null);
        await service.login(login(), META);
        expect(security.hashPassword).toHaveBeenCalledWith('boot');
        expect(repo.createBootstrapOwnerIfMissing).toHaveBeenCalledWith({
          email: 'owner@ruvlora.test',
          passwordHash: 'bootstrap-hash',
          fullName: 'Ruvlora Owner',
        });
      });

      it('skips when the owner exists, the email differs, or no password is set', async () => {
        for (const [config, email] of [
          [env, login().email],
          [env, 'staff@ruvlora.test'],
          [{ ADMIN_BOOTSTRAP_EMAIL: env.ADMIN_BOOTSTRAP_EMAIL }, login().email],
        ] as const) {
          const { service, repo } = setup({}, { AUTH_TOTP_ENCRYPTION_KEY: KEY, ...config });
          // No owner yet, except in the "owner exists" case: only the guard can stop the create.
          if (email !== login().email || !('ADMIN_BOOTSTRAP_PASSWORD' in config)) {
            repo.findAdminByEmail.mockResolvedValueOnce(null);
          }
          await withEnv(
            { ADMIN_BOOTSTRAP_EMAIL: undefined, ADMIN_BOOTSTRAP_PASSWORD: undefined },
            () => service.login(login(email), META).catch(() => undefined),
          );
          expect(repo.createBootstrapOwnerIfMissing).not.toHaveBeenCalled();
        }
      });
    });
  });

  describe('enrollMfa', () => {
    it.each([null, '  short  '])('missing/short challenge %p → 401 REQUIRED', async (raw) => {
      const { service, repo } = setup();
      await expect(service.enrollMfa(raw)).rejects.toMatchObject({
        response: { code: 'MFA_CHALLENGE_REQUIRED' },
      });
      expect(repo.findActiveMfaChallenge).not.toHaveBeenCalled();
    });

    it('expired challenge → 401 EXPIRED', async () => {
      const { service } = setup({ findActiveMfaChallenge: jest.fn().mockResolvedValue(null) });
      await expect(service.enrollMfa(TOKEN)).rejects.toMatchObject({
        response: { code: 'MFA_CHALLENGE_EXPIRED' },
      });
    });

    it.each([
      ['gone', null],
      ['inactive', admin({ isActive: false })],
    ])('%s admin → 401 UNAVAILABLE', async (_l, found) => {
      const { service } = setup({ findAdminById: jest.fn().mockResolvedValue(found) });
      await expect(service.enrollMfa(TOKEN)).rejects.toMatchObject({
        response: { code: 'ACCOUNT_UNAVAILABLE' },
      });
    });

    it('already enrolled → 409', async () => {
      const { service } = setup();
      await expect(service.enrollMfa(TOKEN)).rejects.toMatchObject({ status: 409 });
    });

    it('an empty pending secret in the challenge is replaced, keeping the other metadata', async () => {
      const { service, repo } = setup({
        findAdminById: jest.fn().mockResolvedValue(admin({ mfaEnrolledAt: null })),
        findActiveMfaChallenge: jest
          .fn()
          .mockResolvedValue(challenge({ rememberMe: true, pendingTotpSecretEncrypted: '' })),
      });
      const out = await service.enrollMfa(TOKEN);
      const saved = repo.updateMfaChallengeMetadata.mock.calls[0]?.[1] ?? {};
      expect(saved['rememberMe']).toBe(true);
      expect(decryptTotpSecret(String(saved['pendingTotpSecretEncrypted']), KEY)).toBe(out.secret);
    });
  });

  describe('verifyMfa', () => {
    const secret = generateTotpSecret();
    const enrolled = () => admin({ totpSecretEncrypted: encryptTotpSecret(secret, KEY) });
    const verify = (over: Record<string, unknown> = {}) => ({
      rawChallengeToken: TOKEN,
      code: generateTotpCode(secret),
      ...over,
    });

    it.each([null, 'short'])('missing/short challenge %p → 401 REQUIRED', async (raw) => {
      const { service } = setup();
      await expect(
        service.verifyMfa(verify({ rawChallengeToken: raw }), META),
      ).rejects.toMatchObject({
        response: { code: 'MFA_CHALLENGE_REQUIRED' },
      });
    });

    it('expired challenge → 401 EXPIRED before the lockout check', async () => {
      const { service, security } = setup({
        findActiveMfaChallenge: jest.fn().mockResolvedValue(null),
      });
      await expect(service.verifyMfa(verify(), META)).rejects.toMatchObject({
        response: { code: 'MFA_CHALLENGE_EXPIRED' },
      });
      expect(security.assertNotLockedOut).not.toHaveBeenCalled();
    });

    it.each([
      ['gone', null],
      ['inactive', admin({ isActive: false })],
      ['locked', admin({ isLocked: true })],
    ])('%s admin → challenge burned, 401 UNAVAILABLE', async (_l, found) => {
      const { service, security } = setup({ findAdminById: jest.fn().mockResolvedValue(found) });
      await expect(service.verifyMfa(verify(), META)).rejects.toMatchObject({
        response: { code: 'ACCOUNT_UNAVAILABLE' },
      });
      expect(security.consumeSingleUseToken).toHaveBeenCalledWith(
        expect.objectContaining({ rawToken: TOKEN, purpose: 'mfa_challenge' }),
      );
    });

    it('no secret to check against (enrolled without one, or enrolling without a pending one) → 400', async () => {
      for (const [found, meta] of [
        [admin(), null],
        [admin({ mfaEnrolledAt: null }), { pendingTotpSecretEncrypted: 42 }],
      ] as const) {
        const { service } = setup({
          findAdminById: jest.fn().mockResolvedValue(found),
          findActiveMfaChallenge: jest.fn().mockResolvedValue(challenge(meta)),
        });
        await expect(service.verifyMfa(verify(), META)).rejects.toMatchObject({
          response: { code: 'MFA_NOT_ENROLLED' },
        });
      }
    });

    it('wrong code: 401 INVALID_TOTP_CODE; the 5th failure burns the challenge instead', async () => {
      const { service, security } = setup({
        findAdminById: jest.fn().mockResolvedValue(enrolled()),
      });
      security.recordFailedAttempt.mockResolvedValueOnce({ failedCount: 4 });
      await expect(service.verifyMfa(verify({ code: WRONG_CODE }), META)).rejects.toMatchObject({
        response: { code: 'INVALID_TOTP_CODE' },
      });
      expect(security.consumeSingleUseToken).not.toHaveBeenCalled();
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: 'mfa_failed', metadataJson: { failedCount: 4 } }),
      );

      security.recordFailedAttempt.mockResolvedValueOnce({ failedCount: 5 });
      await expect(service.verifyMfa(verify({ code: WRONG_CODE }), META)).rejects.toMatchObject({
        response: { code: 'MFA_CHALLENGE_INVALIDATED' },
      });
      expect(security.consumeSingleUseToken).toHaveBeenCalledTimes(1);
    });

    it('right code but the challenge was used meanwhile → 401, no session', async () => {
      const { service, repo, security } = setup({
        findAdminById: jest.fn().mockResolvedValue(enrolled()),
      });
      security.consumeSingleUseToken.mockResolvedValue(null);
      await expect(service.verifyMfa(verify(), META)).rejects.toMatchObject({
        response: { code: 'MFA_CHALLENGE_EXPIRED' },
      });
      expect(repo.createSession).not.toHaveBeenCalled();
    });

    it('first enrollment lost to a parallel one → 409, no session', async () => {
      const { service, repo } = setup({
        findAdminById: jest.fn().mockResolvedValue(admin({ mfaEnrolledAt: null })),
        findActiveMfaChallenge: jest
          .fn()
          .mockResolvedValue(
            challenge({ pendingTotpSecretEncrypted: encryptTotpSecret(secret, KEY) }),
          ),
        saveInitialTotpEnrollment: jest.fn().mockResolvedValue(null),
      });
      await expect(service.verifyMfa(verify(), META)).rejects.toMatchObject({ status: 409 });
      expect(repo.createSession).not.toHaveBeenCalled();
    });

    it('remember device: stores a 30-day device and adds its cookie; rememberMe comes from the challenge', async () => {
      const { service, repo, security } = setup({
        findAdminById: jest.fn().mockResolvedValue(enrolled()),
        findActiveMfaChallenge: jest.fn().mockResolvedValue(challenge({ rememberMe: true })),
      });
      security.generateOpaqueToken
        .mockReturnValueOnce({ rawToken: 'raw', tokenHash: 'next' })
        .mockReturnValueOnce({ rawToken: 'device-raw', tokenHash: 'device-hash' });
      const out = await service.verifyMfa(verify({ rememberDevice: true }), META);
      expect(repo.createSession).toHaveBeenCalledWith(
        expect.objectContaining({ rememberMe: true, mfaVerified: true }),
      );
      const device = repo.createTrustedDevice.mock.calls[0]?.[0];
      expect(device?.tokenHash).toBe('device-hash');
      expect(device!.expiresAt.getTime() - Date.now()).toBeGreaterThan(29 * 86_400_000);
      expect(out.cookies.at(-1)).toContain('device-raw');
      expect(out.cookies).toHaveLength(4);
    });
  });

  describe('refreshSession', () => {
    it('no token → 401 MISSING; unknown token → 401 INVALID', async () => {
      const { service, repo } = setup({
        findSessionByTokenHash: jest.fn().mockResolvedValue(null),
      });
      await expect(service.refreshSession(null, META)).rejects.toMatchObject({
        response: { code: 'MISSING_REFRESH_TOKEN' },
      });
      await expect(service.refreshSession('rt', META)).rejects.toMatchObject({
        response: { code: 'INVALID_REFRESH_TOKEN' },
      });
      expect(repo.findSessionByTokenHash).toHaveBeenCalledWith('h(rt)');
    });

    it.each([
      ['rotated', { rotatedAt: new Date(NOW) }],
      ['revoked', { revokedAt: new Date(NOW) }],
    ])('%s token reused → whole family revoked, audited, 401 COMPROMISED', async (_l, over) => {
      const { service, repo, security } = setup({
        findSessionByTokenHash: jest.fn().mockResolvedValue(session(over)),
      });
      await expect(service.refreshSession('rt', META)).rejects.toMatchObject({
        response: { code: 'SESSION_COMPROMISED' },
      });
      expect(repo.revokeSessionFamily).toHaveBeenCalledWith('f1', expect.any(Date));
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: 'refresh_reuse_detected' }),
      );
      expect(repo.rotateSessionAtomic).not.toHaveBeenCalled();
    });

    it('expired session → that token revoked, 401 EXPIRED', async () => {
      const { service, repo } = setup({
        findSessionByTokenHash: jest
          .fn()
          .mockResolvedValue(session({ expiresAt: new Date(NOW - 1) })),
      });
      await expect(service.refreshSession('rt', META)).rejects.toMatchObject({
        response: { code: 'SESSION_EXPIRED' },
      });
      expect(repo.revokeSessionByTokenHash).toHaveBeenCalledWith('h(rt)', expect.any(Date));
      expect(repo.revokeSessionFamily).not.toHaveBeenCalled();
    });

    it.each([
      ['gone', null],
      ['inactive', admin({ isActive: false })],
      ['locked', admin({ isLocked: true })],
      ['lock running', admin({ lockedUntil: new Date(NOW + 60_000) })],
      ['two-factor on but never enrolled', admin({ mfaEnrolledAt: null })],
    ])('%s admin → family revoked, 401 UNAVAILABLE', async (_l, found) => {
      const { service, repo } = setup({ findAdminById: jest.fn().mockResolvedValue(found) });
      await expect(service.refreshSession('rt', META)).rejects.toMatchObject({
        response: { code: 'ACCOUNT_UNAVAILABLE' },
      });
      expect(repo.revokeSessionFamily).toHaveBeenCalledWith('f1', expect.any(Date));
    });

    it('lost rotation race → family revoked, 401 COMPROMISED', async () => {
      const { service, repo } = setup({ rotateSessionAtomic: jest.fn().mockResolvedValue(null) });
      await expect(service.refreshSession('rt', META)).rejects.toMatchObject({
        response: { code: 'SESSION_COMPROMISED' },
      });
      expect(repo.revokeSessionFamily).toHaveBeenCalled();
    });

    it('rotation keeps remember-me and the two-factor level of the parent', async () => {
      const { service, repo, auth } = setup({
        findAdminById: jest.fn().mockResolvedValue(admin({ mfaEnabled: false })),
        findSessionByTokenHash: jest
          .fn()
          .mockResolvedValue(session({ rememberMe: true, mfaVerified: false })),
      });
      await service.refreshSession('rt', META);
      expect(repo.rotateSessionAtomic.mock.calls[0]?.[0].nextSession).toMatchObject({
        rememberMe: true,
        mfaVerified: false,
        parentTokenHash: 'th',
      });
      expect(auth.signAccessToken).toHaveBeenCalledWith(
        expect.objectContaining({ sessionId: 's2', aal: 'aal1', mfaOff: true }),
      );
    });
  });

  describe('logout / logoutAll / revokeTrustedDevices', () => {
    it('logout with no or an unknown token only clears cookies, no audit', async () => {
      const { service, repo, security } = setup();
      expect((await service.logout(null, META)).cookies).toHaveLength(3);
      expect(repo.revokeSessionByTokenHash).not.toHaveBeenCalled();
      await service.logout('rt', META);
      expect(repo.revokeSessionByTokenHash).toHaveBeenCalledWith('h(rt)', expect.any(Date));
      expect(security.recordAuditEvent).not.toHaveBeenCalled();
    });

    it('logout of a live session is audited', async () => {
      const { service, security } = setup({
        revokeSessionByTokenHash: jest.fn().mockResolvedValue(session()),
      });
      await service.logout('rt', META);
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: 'logout', sessionId: 's1' }),
      );
    });

    it('logoutAll / revokeTrustedDevices with no session id audit a null session', async () => {
      const { service, security } = setup({ revokeTrustedDevices: jest.fn().mockResolvedValue(1) });
      const user = { id: 'a1', role: 'owner' } as never;
      await expect(service.logoutAll(user, META)).resolves.toMatchObject({ allDevices: true });
      expect(security.recordAuditEvent).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sessionId: null,
          metadataJson: { revokedCount: 2, revokedDevices: 1 },
        }),
      );
      await expect(service.revokeTrustedDevices(user, META)).resolves.toMatchObject({
        revokedCount: 1,
      });
      expect(security.recordAuditEvent).toHaveBeenLastCalledWith(
        expect.objectContaining({ sessionId: null, eventType: 'trusted_devices_revoked' }),
      );
    });
  });

  describe('disableMfa', () => {
    it('unusable account → 401 before the password is checked', async () => {
      const { service, security } = setup({
        findAdminById: jest.fn().mockResolvedValue(admin({ isActive: false })),
      });
      await expect(service.disableMfa(USER, 'pw', META)).rejects.toMatchObject({
        response: { code: 'ACCOUNT_UNAVAILABLE' },
      });
      expect(security.verifyPassword).not.toHaveBeenCalled();
    });

    it('wrong password → counted against the login lockout, 401, two-factor stays on', async () => {
      const { service, repo, security } = setup();
      security.verifyPassword.mockResolvedValue(false);
      await expect(service.disableMfa(USER, 'bad', META)).rejects.toMatchObject({
        response: { code: 'INVALID_PASSWORD' },
      });
      expect(security.recordFailedAttempt).toHaveBeenCalledWith(
        expect.objectContaining({ scope: 'admin_login', identifier: 'owner@ruvlora.test' }),
      );
      expect(repo.disableMfa).not.toHaveBeenCalled();
    });

    it('already off → no write, no audit, no cookie', async () => {
      const { service, repo, security } = setup({
        findAdminById: jest.fn().mockResolvedValue(admin({ mfaEnabled: false })),
      });
      const out = await service.disableMfa({ id: 'a1', aal: 'aal1' } as never, 'pw', META);
      expect(out).toMatchObject({
        cookies: [],
        admin: { mfaVerified: false, trustedDeviceCount: 0 },
      });
      expect(repo.disableMfa).not.toHaveBeenCalled();
      expect(security.recordAuditEvent).not.toHaveBeenCalled();
    });

    it('row vanished on update → answers with the loaded admin, still revokes devices', async () => {
      const { service, repo } = setup({ disableMfa: jest.fn().mockResolvedValue(null) });
      const out = await service.disableMfa(USER, 'pw', META);
      expect(out.admin.email).toBe('owner@ruvlora.test');
      expect(repo.revokeTrustedDevices).toHaveBeenCalled();
      expect(out.cookies).toHaveLength(1);
    });
  });

  describe('setupMfa / enableMfa', () => {
    const off = (over: Partial<AdminUser> = {}) =>
      jest.fn().mockResolvedValue(admin({ mfaEnabled: false, ...over }));

    it('setupMfa: already on → 409; a pending secret is reused, not replaced', async () => {
      const { service, repo } = setup();
      await expect(service.setupMfa(USER)).rejects.toMatchObject({
        response: { code: 'MFA_ALREADY_ENABLED' },
      });

      const secret = generateTotpSecret();
      repo.findAdminById = off({ totpSecretEncrypted: encryptTotpSecret(secret, KEY) });
      await expect(service.setupMfa(USER)).resolves.toMatchObject({ secret });
      expect(repo.savePendingTotpSecret).not.toHaveBeenCalled();
    });

    it('setupMfa: turned on in between (save refused) → 409', async () => {
      const { service } = setup({
        findAdminById: off(),
        savePendingTotpSecret: jest.fn().mockResolvedValue(false),
      });
      await expect(service.setupMfa(USER)).rejects.toMatchObject({ status: 409 });
    });

    const secret = generateTotpSecret();
    const pending = () => off({ totpSecretEncrypted: encryptTotpSecret(secret, KEY) });

    it('enableMfa: already on → 409; no pending secret or no session → 400', async () => {
      const { service, repo } = setup();
      await expect(service.enableMfa(USER, '000000', META)).rejects.toMatchObject({ status: 409 });

      repo.findAdminById = off();
      await expect(service.enableMfa(USER, '000000', META)).rejects.toMatchObject({
        response: { code: 'MFA_SETUP_REQUIRED' },
      });
      repo.findAdminById = pending();
      await expect(
        service.enableMfa({ id: 'a1' } as never, generateTotpCode(secret), META),
      ).rejects.toMatchObject({ response: { code: 'MFA_SETUP_REQUIRED' } });
      expect(repo.enableMfa).not.toHaveBeenCalled();
    });

    it('enableMfa: wrong code → failed attempt + audit, 401, still off', async () => {
      const { service, repo, security } = setup({ findAdminById: pending() });
      await expect(service.enableMfa(USER, WRONG_CODE, META)).rejects.toMatchObject({
        response: { code: 'INVALID_TOTP_CODE' },
      });
      expect(security.recordFailedAttempt).toHaveBeenCalledWith(
        expect.objectContaining({ scope: 'admin_mfa', identifier: 'a1' }),
      );
      expect(security.recordAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({ metadataJson: { failedCount: 1, context: 'enable' } }),
      );
      expect(repo.enableMfa).not.toHaveBeenCalled();
    });

    it('enableMfa: lost to a parallel enable → 409, session not upgraded', async () => {
      const { service, repo } = setup({
        findAdminById: pending(),
        enableMfa: jest.fn().mockResolvedValue(null),
      });
      await expect(service.enableMfa(USER, generateTotpCode(secret), META)).rejects.toMatchObject({
        status: 409,
      });
      expect(repo.markSessionMfaVerified).not.toHaveBeenCalled();
    });

    it('enableMfa: session row gone → access cookie still issued without remember-me', async () => {
      const { service, repo, auth } = setup({
        findAdminById: pending(),
        findSessionById: jest.fn().mockResolvedValue(null),
      });
      const out = await service.enableMfa(USER, generateTotpCode(secret), META);
      expect(repo.markSessionMfaVerified).toHaveBeenCalledWith('s1');
      expect(auth.signAccessToken).toHaveBeenCalledWith(expect.objectContaining({ aal: 'aal2' }));
      expect(out.cookies).toHaveLength(1);
      expect(out.cookies[0]).not.toMatch(/Max-Age/i);
    });
  });

  describe('getCurrentAdmin', () => {
    afterEach(() => jest.useRealTimers());

    it('no session id → two-factor level from the token, device count included', async () => {
      const { service, repo } = setup();
      const out = await service.getCurrentAdmin({ id: 'a1', aal: 'aal1' } as never);
      expect(out.admin).toMatchObject({ mfaVerified: false, trustedDeviceCount: 3 });
      expect(repo.findSessionById).not.toHaveBeenCalled();
    });

    it.each([
      ['gone', null],
      ['revoked', session({ revokedAt: new Date(NOW) })],
      ['expired', session({ expiresAt: new Date(NOW - 1) })],
      ['expiring this very millisecond', session({ expiresAt: new Date(NOW) })],
      ['password-only while two-factor is on', session({ mfaVerified: false })],
    ])('%s session → 401 SESSION_REVOKED', async (_l, found) => {
      jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'queueMicrotask'] });
      const { service } = setup({ findSessionById: jest.fn().mockResolvedValue(found) });
      await expect(service.getCurrentAdmin(USER)).rejects.toMatchObject({
        response: { code: 'SESSION_REVOKED' },
      });
    });

    it('the session row wins over the token claim', async () => {
      const { service } = setup({
        findAdminById: jest
          .fn()
          .mockResolvedValue(admin({ mfaEnabled: false, mfaEnrolledAt: null })),
        findSessionById: jest.fn().mockResolvedValue(session({ mfaVerified: false })),
      });
      const out = await service.getCurrentAdmin(USER);
      expect(out.admin).toMatchObject({ mfaVerified: false, mfaEnrolledAt: null });
    });
  });
});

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
    for (const m of ['from', 'limit', 'returning', 'onConflictDoNothing']) chain[m] = () => chain;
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

describe('DrizzleAdminAuthRepository (no repo injected)', () => {
  const repo = (
    new AdminAuthService({} as never, {} as never, {} as never) as unknown as {
      repo: AdminAuthRepositoryPort;
    }
  ).repo;
  const now = new Date(NOW);
  const owner = { email: 'o@r.test', passwordHash: 'h', fullName: 'O' };
  const nextSession = {
    userId: 'a1',
    familyId: 'f1',
    tokenHash: 'n',
    parentTokenHash: 'o',
    rememberMe: false,
    mfaVerified: true,
    expiresAt: now,
  };

  it('finders and single-row updates return null when no row matches', async () => {
    fakeDb();
    await expect(repo.findAdminByEmail('x')).resolves.toBeNull();
    await expect(repo.findAdminById('x')).resolves.toBeNull();
    await expect(repo.findActiveMfaChallenge('t', now)).resolves.toBeNull();
    await expect(repo.findSessionByTokenHash('t')).resolves.toBeNull();
    await expect(repo.findSessionById('s')).resolves.toBeNull();
    await expect(repo.revokeSessionByTokenHash('t', now)).resolves.toBeNull();
    await expect(repo.disableMfa('a1', now)).resolves.toBeNull();
    await expect(repo.enableMfa('a1', now)).resolves.toBeNull();
    await expect(
      repo.saveInitialTotpEnrollment({ adminId: 'a1', totpSecretEncrypted: 'e', now }),
    ).resolves.toBeNull();
    await expect(repo.countActiveTrustedDevices('a1', now)).resolves.toBe(0);
  });

  it('createBootstrapOwnerIfMissing: existing → no insert; inserted; lost race → re-read; nothing → throws', async () => {
    let calls = fakeDb([admin()]);
    await expect(repo.createBootstrapOwnerIfMissing(owner)).resolves.toMatchObject({ id: 'a1' });
    expect(calls.map((c) => c.op)).toEqual(['select']);

    calls = fakeDb([], [admin({ id: 'new' })]);
    await expect(repo.createBootstrapOwnerIfMissing(owner)).resolves.toMatchObject({ id: 'new' });
    expect(calls[1]?.values).toMatchObject({ role: 'owner', isActive: true, email: 'o@r.test' });

    calls = fakeDb([], [], [admin({ id: 'racer' })]);
    await expect(repo.createBootstrapOwnerIfMissing(owner)).resolves.toMatchObject({ id: 'racer' });
    expect(calls.map((c) => c.op)).toEqual(['select', 'insert', 'select']);

    fakeDb([], [], []);
    await expect(repo.createBootstrapOwnerIfMissing(owner)).rejects.toThrow(
      'Failed to bootstrap owner admin account',
    );
  });

  it('createSession nulls optional fields and throws when no row comes back', async () => {
    const calls = fakeDb([session()], []);
    const input = { ...nextSession, appScope: 'admin' as const, parentTokenHash: undefined };
    await repo.createSession(input);
    expect(calls[0]?.values).toMatchObject({
      parentSessionId: null,
      parentTokenHash: null,
      ipAddress: null,
      userAgent: null,
    });
    await expect(repo.createSession(input)).rejects.toThrow('Failed to insert admin auth session');
  });

  it('rotateSessionAtomic: only a live, unrotated admin parent; lost race → null, no insert', async () => {
    let calls = fakeDb([]);
    await expect(
      repo.rotateSessionAtomic({ currentSessionId: 's1', now, nextSession }),
    ).resolves.toBeNull();
    expect(calls.map((c) => c.op)).toEqual(['update']);
    expect(calls[0]?.sql).toMatch(
      /"app_scope" = \$2.*"rotated_at" is null.*"revoked_at" is null.*"expires_at" > \$3/,
    );
    expect(calls[0]?.params?.[1]).toBe('admin');

    calls = fakeDb([{ id: 's1' }], []);
    await expect(
      repo.rotateSessionAtomic({ currentSessionId: 's1', now, nextSession }),
    ).resolves.toBeNull();
    expect(calls[1]?.values).toMatchObject({
      parentSessionId: 's1',
      appScope: 'admin',
      ipAddress: null,
    });
  });

  it('two-factor writes are guarded: enrol only once, pending secret / enable only while off', async () => {
    let calls = fakeDb([]);
    await repo.saveInitialTotpEnrollment({ adminId: 'a1', totpSecretEncrypted: 'e', now });
    expect(calls[0]?.sql).toMatch(/"mfa_enrolled_at" is null/);

    calls = fakeDb([]);
    await expect(
      repo.savePendingTotpSecret({ adminId: 'a1', totpSecretEncrypted: 'e', now }),
    ).resolves.toBe(false);
    expect(calls[0]?.sql).toMatch(/"mfa_enabled" = \$2/);
    expect(calls[0]?.params).toEqual(['a1', false]);

    calls = fakeDb([]);
    await repo.enableMfa('a1', now);
    expect(calls[0]?.sql).toMatch(/"mfa_enabled" = \$2.*"totp_secret_encrypted" is not null/);

    calls = fakeDb([]);
    await repo.disableMfa('a1', now);
    expect(calls[0]?.set).toMatchObject({
      mfaEnabled: false,
      totpSecretEncrypted: null,
      mfaEnrolledAt: null,
    });
  });

  it('trusted devices: only live devices of that admin count or match', async () => {
    let calls = fakeDb([]);
    await expect(repo.useTrustedDevice({ adminId: 'a1', tokenHash: 't', now })).resolves.toBe(
      false,
    );
    expect(calls[0]?.sql).toMatch(
      /"admin_id" = \$1.*"token_hash" = \$2.*"revoked_at" is null.*"expires_at" > \$3/,
    );

    calls = fakeDb([{ id: 'd1' }, { id: 'd2' }]);
    await expect(repo.revokeTrustedDevices('a1', now)).resolves.toBe(2);
    expect(calls[0]?.sql).toMatch(/"revoked_at" is null/);

    fakeDb([{ count: 4 }]);
    await expect(repo.countActiveTrustedDevices('a1', now)).resolves.toBe(4);

    calls = fakeDb();
    await repo.createTrustedDevice({ adminId: 'a1', tokenHash: 't', expiresAt: now });
    expect(calls[0]?.values).toMatchObject({ ipAddress: null, userAgent: null });
  });

  it('session and challenge writes are scoped to the right rows', async () => {
    let calls = fakeDb([{ id: 'a' }]);
    await expect(repo.revokeAllAdminSessions('a1', now)).resolves.toBe(1);
    expect(calls[0]?.params).toEqual(['a1', 'admin']);

    calls = fakeDb([{ id: 'a' }, { id: 'b' }], [], []);
    await expect(repo.revokeSessionFamily('f1', now)).resolves.toBe(2);
    expect(calls[0]?.sql).toMatch(/"family_id" = \$1 and "auth_sessions"\."revoked_at" is null/);
    await repo.markSessionMfaVerified('s1');
    expect(calls[1]).toMatchObject({ set: { mfaVerified: true }, params: ['s1', 'admin'] });
    await repo.updateMfaChallengeMetadata('t1', { rememberMe: true });
    expect(calls[2]).toMatchObject({ set: { metadataJson: { rememberMe: true } }, params: ['t1'] });
  });
});
