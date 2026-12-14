import { DEFAULT_FRAUD_CHECK_SETTINGS } from '@ruvlora/shared';
import { waitUntil } from '@vercel/functions';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { FraudCheckService, lastQuotaReset } from '../src/modules/fraud-check/fraud-check.service';
import type {
  FraudCheckOrder,
  FraudCheckRepository,
  FraudCheckRow,
} from '../src/modules/fraud-check/fraud-check.repository';
import type {
  FraudCheckProvider,
  ProviderOutcome,
} from '../src/modules/fraud-check/fraud-check.provider';

jest.mock('@vercel/functions', () => ({ waitUntil: jest.fn() }));

const NOW = new Date('2026-12-08T10:00:00.000Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const id = (n: number) => `123e4567-e89b-12d3-a456-4266141740${String(n).padStart(2, '0')}`;

const RESULT = {
  provider: 'smartpos' as const,
  totalParcels: 10,
  delivered: 9,
  returned: 1,
  successRate: 90,
  reports: 0,
  couriers: [{ name: 'Steadfast', total: 10, delivered: 9, returned: 1 }],
};

/** In-memory stand-in with the same claim rule as the SQL upsert. */
class FakeRepository {
  orders = new Map<string, FraudCheckOrder>();
  rows = new Map<string, FraudCheckRow>();

  addOrder(orderId: string, phone: string, extra: Partial<FraudCheckOrder> = {}) {
    this.orders.set(orderId, { id: orderId, phone, trashed: false, blocked: false, ...extra });
  }

  addRow(orderId: string, patch: Partial<FraudCheckRow>) {
    this.rows.set(orderId, { ...this.blank(orderId, '01712345678'), ...patch });
  }

  private blank(orderId: string, phone: string): FraudCheckRow {
    const now = new Date();
    return {
      orderId,
      phone,
      status: 'pending',
      provider: null,
      totalParcels: 0,
      delivered: 0,
      returned: 0,
      reports: 0,
      successRate: null,
      couriers: [],
      attempts: 0,
      lastError: null,
      checkedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  findOrder = jest.fn(async (orderId: string) => this.orders.get(orderId) ?? null);

  claim = jest.fn(async (orderId: string, phone: string, staleBefore: Date) => {
    const existing = this.rows.get(orderId);
    if (existing && existing.status === 'pending' && existing.updatedAt >= staleBefore) {
      return null;
    }
    const row = existing
      ? { ...existing, phone, status: 'pending', updatedAt: new Date() }
      : this.blank(orderId, phone);
    this.rows.set(orderId, row);
    return { ...row };
  });

  findReusable = jest.fn(async (phones: string[], since: Date, excludeOrderId: string) => {
    const hits = [...this.rows.values()].filter(
      (r) =>
        r.orderId !== excludeOrderId &&
        r.status === 'done' &&
        phones.includes(r.phone) &&
        r.checkedAt !== null &&
        r.checkedAt >= since,
    );
    return hits.sort((a, b) => b.checkedAt!.getTime() - a.checkedAt!.getTime())[0] ?? null;
  });

  save = jest.fn(async (orderId: string, patch: Partial<FraudCheckRow>) => {
    const row = { ...this.rows.get(orderId)!, ...patch, updatedAt: new Date() };
    this.rows.set(orderId, row);
    return { ...row };
  });

  settings: unknown = null;
  findSettings = jest.fn(async () => this.settings);
  saveSettings = jest.fn(async (value: unknown) => {
    this.settings = value;
  });

  findByOrderIds = jest.fn(async (ids: string[]) =>
    ids.flatMap((orderId) => (this.rows.has(orderId) ? [this.rows.get(orderId)!] : [])),
  );
}

function makeProvider(outcome: ProviderOutcome = { ok: true, result: RESULT }) {
  return {
    name: 'smartpos' as const,
    isConfigured: jest.fn(() => true),
    check: jest.fn(async (_phone: string) => outcome),
    getQuota: jest.fn(async () => null),
  } satisfies FraudCheckProvider;
}

describe('FraudCheckService', () => {
  let repo: FakeRepository;
  let provider: ReturnType<typeof makeProvider>;
  let service: FraudCheckService;

  const build = (p = makeProvider()) => {
    provider = p;
    service = new FraudCheckService(repo as unknown as FraudCheckRepository, provider);
  };

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    jest.setSystemTime(NOW);
    repo = new FakeRepository();
    build();
    (waitUntil as jest.Mock).mockReset();
  });

  afterEach(() => jest.useRealTimers());

  describe('runCheck', () => {
    it('stores a done row with the counts and the local phone form', async () => {
      repo.addOrder(id(1), '+8801712345678');
      const row = await service.runCheck(id(1));

      expect(provider.check).toHaveBeenCalledWith('01712345678');
      expect(row).toMatchObject({
        phone: '01712345678',
        status: 'done',
        provider: 'smartpos',
        totalParcels: 10,
        delivered: 9,
        returned: 1,
        reports: 0,
        successRate: '90.00',
        couriers: RESULT.couriers,
        attempts: 1,
        lastError: null,
        checkedAt: NOW,
      });
    });

    it('reuses a done check of another spelling from the last 24 h without calling the provider', async () => {
      const checkedAt = new Date(NOW.getTime() - 23 * HOUR);
      repo.addRow(id(1), {
        phone: '01712345678',
        status: 'done',
        provider: 'smartpos',
        totalParcels: 4,
        delivered: 2,
        returned: 2,
        successRate: '50.00',
        checkedAt,
        attempts: 1,
      });
      repo.addOrder(id(2), '+8801712345678');

      const row = await service.runCheck(id(2));

      expect(provider.check).not.toHaveBeenCalled();
      expect(repo.findReusable.mock.calls[0]?.[0]).toEqual(
        expect.arrayContaining(['01712345678', '+8801712345678']),
      );
      expect(row).toMatchObject({
        status: 'done',
        totalParcels: 4,
        successRate: '50.00',
        checkedAt,
      });
    });

    it('calls the provider again when the last check is older than 24 h', async () => {
      repo.addRow(id(1), {
        status: 'done',
        checkedAt: new Date(NOW.getTime() - 25 * HOUR),
      });
      repo.addOrder(id(2), '01712345678');

      await service.runCheck(id(2));
      expect(provider.check).toHaveBeenCalledTimes(1);
    });

    it('stores a failure with its reason instead of throwing', async () => {
      build(makeProvider({ ok: false, reason: 'SmartPOS timed out', retryable: true }));
      repo.addOrder(id(1), '01712345678');

      const row = await service.runCheck(id(1));
      expect(row).toMatchObject({ status: 'failed', lastError: 'SmartPOS timed out', attempts: 1 });
    });

    it('marks a non-retryable failure as out of automatic attempts', async () => {
      build(makeProvider({ ok: false, reason: 'API key rejected', retryable: false }));
      repo.addOrder(id(1), '01712345678');

      const row = await service.runCheck(id(1));
      expect(row).toMatchObject({ status: 'failed', lastError: 'API key rejected', attempts: 3 });
    });

    it('stores a failure when the provider throws unexpectedly', async () => {
      const p = makeProvider();
      p.check.mockRejectedValueOnce(new Error('boom'));
      build(p);
      repo.addOrder(id(1), '01712345678');

      await expect(service.runCheck(id(1))).resolves.toMatchObject({
        status: 'failed',
        lastError: 'Unexpected error',
        attempts: 1,
      });
    });

    it('stores disabled without a provider call when no key is configured', async () => {
      const p = makeProvider();
      p.isConfigured.mockReturnValue(false);
      build(p);
      repo.addOrder(id(1), '01712345678');

      const row = await service.runCheck(id(1));
      expect(p.check).not.toHaveBeenCalled();
      expect(row).toMatchObject({ status: 'disabled', attempts: 0 });
    });

    it('skips orders in Trash and from blocked numbers, unless run by hand', async () => {
      repo.addOrder(id(1), '01712345678', { trashed: true });
      repo.addOrder(id(2), '01812345678', { blocked: true });

      await expect(service.runCheck(id(1))).resolves.toBeNull();
      await expect(service.runCheck(id(2))).resolves.toBeNull();
      expect(repo.claim).not.toHaveBeenCalled();

      await expect(service.runCheck(id(1), { manual: true })).resolves.toMatchObject({
        status: 'done',
      });
    });

    it('returns null for an unknown order', async () => {
      await expect(service.runCheck(id(9))).resolves.toBeNull();
      expect(provider.check).not.toHaveBeenCalled();
    });

    it('makes one provider call for two concurrent runs of one order', async () => {
      repo.addOrder(id(1), '01712345678');

      const [a, b] = await Promise.all([service.runCheck(id(1)), service.runCheck(id(1))]);
      expect(provider.check).toHaveBeenCalledTimes(1);
      expect([a, b].filter(Boolean)).toHaveLength(1);
    });

    it('a manual run ignores the 24 h reuse and asks the provider', async () => {
      repo.addRow(id(1), { status: 'done', checkedAt: new Date(NOW.getTime() - HOUR) });
      repo.addOrder(id(2), '01712345678');

      await service.runCheck(id(2), { manual: true });
      expect(provider.check).toHaveBeenCalledTimes(1);
    });

    it('counts attempts across retries', async () => {
      build(makeProvider({ ok: false, reason: 'Rate limited', retryable: true }));
      repo.addOrder(id(1), '01712345678');
      repo.addRow(id(1), { status: 'failed', attempts: 2, lastError: 'Rate limited' });

      await expect(service.runCheck(id(1))).resolves.toMatchObject({ attempts: 3 });
    });
  });

  describe('scheduleForOrder', () => {
    it('hands the running check to waitUntil and does not wait for it', async () => {
      let release: (outcome: ProviderOutcome) => void = () => undefined;
      const p = makeProvider();
      p.check.mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
      build(p);
      repo.addOrder(id(1), '01712345678');

      service.scheduleForOrder(id(1));
      expect(waitUntil).toHaveBeenCalledTimes(1);
      const task = (waitUntil as jest.Mock).mock.calls[0][0] as Promise<unknown>;

      release({ ok: true, result: RESULT });
      await task;
      expect(repo.rows.get(id(1))?.status).toBe('done');
    });

    it('never throws, even when the check rejects or waitUntil throws', async () => {
      repo.findOrder.mockRejectedValueOnce(new Error('db down'));
      service.scheduleForOrder(id(1));
      const task = (waitUntil as jest.Mock).mock.calls[0][0] as Promise<unknown>;
      await expect(task).resolves.toBeUndefined();

      (waitUntil as jest.Mock).mockImplementationOnce(() => {
        throw new Error('no context');
      });
      expect(() => service.scheduleForOrder(id(2))).not.toThrow();
    });
  });

  describe('requeueStale', () => {
    it('re-runs stale pending and retryable failed rows, at most 5', () => {
      repo.addRow(id(1), { status: 'pending', updatedAt: ago(3 * MIN) });
      repo.addRow(id(2), { status: 'pending', updatedAt: ago(MIN) });
      repo.addRow(id(3), { status: 'failed', attempts: 2, updatedAt: ago(MIN) });
      repo.addRow(id(4), { status: 'failed', attempts: 3, updatedAt: ago(MIN) });
      repo.addRow(id(5), { status: 'done', updatedAt: ago(HOUR) });
      repo.addRow(id(6), { status: 'disabled', updatedAt: ago(HOUR) });
      for (let n = 10; n < 16; n++) repo.addRow(id(n), { status: 'failed', attempts: 0 });
      const spy = jest.spyOn(service, 'scheduleForOrder').mockImplementation(() => undefined);

      return service
        .requeueStale([1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 14, 15].map(id))
        .then((due) => {
          expect(due).toEqual([id(1), id(3), id(10), id(11), id(12)]);
          expect(spy).toHaveBeenCalledTimes(5);
        });
    });

    it('waits for the next 23:59 Dhaka reset before retrying "Quota used up"', async () => {
      const spy = jest.spyOn(service, 'scheduleForOrder').mockImplementation(() => undefined);
      // NOW is 16:00 Dhaka; the last reset was 23:59 Dhaka yesterday (17:59 UTC).
      repo.addRow(id(1), {
        status: 'failed',
        attempts: 1,
        lastError: 'Quota used up',
        updatedAt: ago(HOUR),
      });
      repo.addRow(id(2), {
        status: 'failed',
        attempts: 1,
        lastError: 'Quota used up',
        updatedAt: new Date('2026-12-07T17:00:00.000Z'),
      });

      await expect(service.requeueStale([id(1), id(2)])).resolves.toEqual([id(2)]);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('does nothing without ids or without a key', async () => {
      await expect(service.requeueStale([])).resolves.toEqual([]);
      expect(repo.findByOrderIds).not.toHaveBeenCalled();

      provider.isConfigured.mockReturnValue(false);
      repo.addRow(id(1), { status: 'failed', attempts: 0 });
      await expect(service.requeueStale([id(1)])).resolves.toEqual([]);
    });
  });

  describe('getSettings', () => {
    it('returns the saved thresholds, or the defaults when unset or invalid', async () => {
      expect(await service.getSettings()).toEqual(DEFAULT_FRAUD_CHECK_SETTINGS);
      repo.settings = { safeFrom: 90, highBelow: 60, minParcels: 5 };
      expect(await service.getSettings()).toEqual(repo.settings);
      repo.settings = { safeFrom: 50, highBelow: 60, minParcels: 5 };
      expect(await service.getSettings()).toEqual(DEFAULT_FRAUD_CHECK_SETTINGS);
    });
  });

  describe('recheck', () => {
    it('checks an old order with no row yet and returns the labelled result', async () => {
      repo.addOrder(id(1), '01712345678');
      const result = await service.recheck(id(1));

      expect(provider.check).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ status: 'done', risk: 'safe', successRate: 90 });
    });

    it('runs for Trash orders and skips the 24 h reuse', async () => {
      repo.addOrder(id(1), '01712345678', { trashed: true });
      repo.addRow(id(2), { status: 'done', checkedAt: ago(HOUR), updatedAt: ago(HOUR) });
      await service.recheck(id(1));
      expect(provider.check).toHaveBeenCalledTimes(1);
    });

    it('refuses with 429 when the order was checked under a minute ago', async () => {
      repo.addOrder(id(1), '01712345678');
      repo.addRow(id(1), { status: 'done', updatedAt: ago(30_000) });

      await expect(service.recheck(id(1))).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });
      expect(provider.check).not.toHaveBeenCalled();
    });

    it('allows a re-check once the minute has passed', async () => {
      repo.addOrder(id(1), '01712345678');
      repo.addRow(id(1), { status: 'done', updatedAt: ago(MIN + 1) });
      await expect(service.recheck(id(1))).resolves.toMatchObject({ status: 'done' });
    });

    it('returns 404 for an unknown order', async () => {
      await expect(service.recheck(id(9))).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('lookup', () => {
    it('reuses a done order check of any phone spelling from the last 24 h, free', async () => {
      repo.addRow(id(1), {
        status: 'done',
        phone: '+8801712345678',
        provider: 'smartpos',
        totalParcels: 10,
        delivered: 9,
        returned: 1,
        successRate: '90.00',
        checkedAt: ago(3 * HOUR),
      });
      const check = await service.lookup('01712345678');
      expect(provider.check).not.toHaveBeenCalled();
      expect(check).toMatchObject({ status: 'done', risk: 'safe', successRate: 90 });
      expect(check.checkedAt).toBe(ago(3 * HOUR).toISOString());
    });

    it('asks the provider when the reuse is older than 24 h, and stores nothing', async () => {
      repo.addRow(id(1), { status: 'done', checkedAt: ago(25 * HOUR) });
      const check = await service.lookup('01712345678');
      expect(provider.check).toHaveBeenCalledWith('01712345678');
      expect(check).toMatchObject({
        status: 'done',
        risk: 'safe',
        provider: 'smartpos',
        totalParcels: 10,
        successRate: 90,
        checkedAt: NOW.toISOString(),
        couriers: RESULT.couriers,
      });
      expect(repo.save).not.toHaveBeenCalled();
      expect(repo.claim).not.toHaveBeenCalled();
    });

    it('labels risk with the owner settings', async () => {
      repo.settings = { safeFrom: 95, highBelow: 50, minParcels: 3 };
      expect((await service.lookup('01712345678')).risk).toBe('medium');
    });

    it('returns the provider failure reason', async () => {
      build(makeProvider({ ok: false, reason: 'Timed out', retryable: true }));
      expect(await service.lookup('01712345678')).toMatchObject({
        status: 'failed',
        risk: null,
        error: 'Timed out',
        checkedAt: null,
      });
    });

    it('is disabled without a key', async () => {
      const p = makeProvider();
      p.isConfigured.mockReturnValue(false);
      build(p);
      expect(await service.lookup('01712345678')).toMatchObject({ status: 'disabled' });
      expect(p.check).not.toHaveBeenCalled();
    });
  });

  describe('settings view and update', () => {
    it('returns settings, whether SmartPOS is configured, and the quota', async () => {
      const quota = { period: 'day' as const, total: 20, used: 2, remaining: 18, resetsAt: null };
      provider.getQuota.mockResolvedValue(quota);
      await expect(service.getSettingsView()).resolves.toEqual({
        settings: DEFAULT_FRAUD_CHECK_SETTINGS,
        configured: { smartpos: true },
        quota,
      });
    });

    it('saves new thresholds with the admin and IP for the audit log', async () => {
      const next = { safeFrom: 90, highBelow: 60, minParcels: 5 };
      await expect(service.updateSettings(next, 'admin-1', '203.0.113.9')).resolves.toEqual(next);
      expect(repo.saveSettings).toHaveBeenCalledWith(next, 'admin-1', '203.0.113.9');
      expect(await service.getSettings()).toEqual(next);
    });
  });

  describe('lastQuotaReset', () => {
    it('is 23:59 Asia/Dhaka (17:59 UTC) on or before the given time', () => {
      expect(lastQuotaReset(new Date('2026-12-08T10:00:00Z')).toISOString()).toBe(
        '2026-12-07T17:59:00.000Z',
      );
      expect(lastQuotaReset(new Date('2026-12-08T17:59:00Z')).toISOString()).toBe(
        '2026-12-08T17:59:00.000Z',
      );
      expect(lastQuotaReset(new Date('2026-12-08T18:30:00Z')).toISOString()).toBe(
        '2026-12-08T17:59:00.000Z',
      );
    });
  });
});
