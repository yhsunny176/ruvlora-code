import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { waitUntil } from '@vercel/functions';
import {
  bdPhoneSpellings,
  DEFAULT_FRAUD_CHECK_SETTINGS,
  FraudCheckSettingsSchema,
  riskLevel,
  toLocalBdPhone,
  type AdminFraudCheck,
  type FraudCheckSettings,
} from '@ruvlora/shared';
import { toAdminFraudCheck } from '../orders/orders-admin.mappers';
import {
  FRAUD_CHECK_PROVIDER,
  type FraudCheckProvider,
  type ProviderQuota,
} from './fraud-check.provider';
import { FraudCheckRepository, type FraudCheckRow } from './fraud-check.repository';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** A `pending` row older than this belongs to a run that died (e.g. a killed function). */
export const PENDING_STALE_MS = 2 * MINUTE;
/** An order's check (automatic or manual) can be re-run by hand once per this long. */
export const RECHECK_COOLDOWN_MS = MINUTE;
/** A `done` check of the same phone is reused for this long. */
export const REUSE_WINDOW_MS = DAY;
/** Automatic runs stop after this many attempts; "Check again" still works. */
export const MAX_AUTO_ATTEMPTS = 3;
/** Most re-runs one admin read may start. */
export const MAX_REQUEUE = 5;
/** Matches the SmartPOS provider's reason when the plan's allowance is spent. */
export const QUOTA_USED_UP = 'Quota used up';

const MAX_ERROR_LENGTH = 200;

/**
 * The SmartPOS allowance resets daily at 23:59 Asia/Dhaka (UTC+6, no DST) = 17:59 UTC.
 * Returns the latest reset at or before `now`.
 */
export function lastQuotaReset(now: Date): Date {
  const reset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 17, 59),
  );
  return reset.getTime() > now.getTime() ? new Date(reset.getTime() - DAY) : reset;
}

export interface FraudCheckSettingsView {
  settings: FraudCheckSettings;
  configured: { smartpos: boolean };
  /** Null without a key or when SmartPOS does not answer. */
  quota: ProviderQuota | null;
}

export interface RunCheckOptions {
  /**
   * An admin's "Check again": also runs for Trash and blocked numbers and skips the 24 h reuse,
   * so it always asks the provider.
   */
  manual?: boolean;
}

/**
 * Courier delivery-history check for an order (spec/SPEC-courier-fraud-check.md).
 * Flag only: it never blocks or changes the order, and it never throws into the order flow.
 */
@Injectable()
export class FraudCheckService {
  private readonly logger = new Logger(FraudCheckService.name);

  constructor(
    private readonly repo: FraudCheckRepository,
    @Inject(FRAUD_CHECK_PROVIDER) private readonly provider: FraudCheckProvider,
  ) {}

  /** The owner's risk thresholds; the defaults when unset or invalid. */
  async getSettings(): Promise<FraudCheckSettings> {
    const parsed = FraudCheckSettingsSchema.safeParse(await this.repo.findSettings());
    return parsed.success ? parsed.data : DEFAULT_FRAUD_CHECK_SETTINGS;
  }

  async getSettingsView(): Promise<FraudCheckSettingsView> {
    const [settings, quota] = await Promise.all([this.getSettings(), this.provider.getQuota()]);
    return { settings, configured: { smartpos: this.provider.isConfigured() }, quota };
  }

  async updateSettings(
    settings: FraudCheckSettings,
    adminId: string,
    ipAddress: string,
  ): Promise<FraudCheckSettings> {
    await this.repo.saveSettings(settings, adminId, ipAddress);
    return settings;
  }

  /**
   * An admin's "Check again" (also "Check now" on old orders with no row). 429 when the order
   * was checked or is being checked within the last minute, so clicks cannot burn the quota.
   */
  async recheck(orderId: string): Promise<AdminFraudCheck | null> {
    const tooSoon = () =>
      new HttpException(
        'This order was checked less than a minute ago. Try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const [existing] = await this.repo.findByOrderIds([orderId]);
    if (existing && existing.updatedAt.getTime() > Date.now() - RECHECK_COOLDOWN_MS) {
      throw tooSoon();
    }

    const row = await this.runCheck(orderId, { manual: true });
    if (!row) {
      // Manual runs skip nothing, so null means an unknown order or a concurrent run.
      const [raced] = await this.repo.findByOrderIds([orderId]);
      throw raced ? tooSoon() : new NotFoundException('Order not found');
    }
    return toAdminFraudCheck(row, await this.getSettings());
  }

  /**
   * Fraud Checker page: any phone, no order. Reuses an order's `done` check from the last 24 h
   * (free), else asks the provider. Nothing is stored, so a repeat lookup spends quota again.
   */
  async lookup(phone: string): Promise<AdminFraudCheck> {
    const settings = await this.getSettings();
    const reused = await this.repo.findReusable(
      bdPhoneSpellings(phone),
      new Date(Date.now() - REUSE_WINDOW_MS),
    );
    if (reused) return toAdminFraudCheck(reused, settings)!;

    const empty = {
      risk: null,
      provider: null,
      totalParcels: 0,
      delivered: 0,
      returned: 0,
      successRate: null,
      reports: 0,
      checkedAt: null,
      error: null,
    } as const;
    if (!this.provider.isConfigured()) return { ...empty, status: 'disabled' };

    const outcome = await this.provider.check(phone);
    if (!outcome.ok) return { ...empty, status: 'failed', error: outcome.reason };
    const { result } = outcome;
    return {
      status: 'done',
      risk: riskLevel(result, settings),
      provider: result.provider,
      totalParcels: result.totalParcels,
      delivered: result.delivered,
      returned: result.returned,
      successRate: result.successRate,
      reports: result.reports,
      checkedAt: new Date().toISOString(),
      error: null,
      couriers: result.couriers,
    };
  }

  /**
   * Runs the check and stores the result. Returns the stored row, or null when the order is
   * unknown, skipped (Trash / blocked, automatic runs only) or already being checked.
   */
  async runCheck(orderId: string, options: RunCheckOptions = {}): Promise<FraudCheckRow | null> {
    const manual = options.manual ?? false;
    const order = await this.repo.findOrder(orderId);
    if (!order) return null;
    if (!manual && (order.trashed || order.blocked)) return null;

    const phone = toLocalBdPhone(order.phone);
    const claimed = await this.repo.claim(orderId, phone, new Date(Date.now() - PENDING_STALE_MS));
    if (!claimed) return null;

    if (!this.provider.isConfigured()) {
      return this.repo.save(orderId, { status: 'disabled', lastError: null });
    }

    const attempts = claimed.attempts + 1;
    try {
      if (!manual) {
        const reused = await this.repo.findReusable(
          bdPhoneSpellings(phone),
          new Date(Date.now() - REUSE_WINDOW_MS),
          orderId,
        );
        if (reused) {
          return this.repo.save(orderId, {
            status: 'done',
            provider: reused.provider,
            totalParcels: reused.totalParcels,
            delivered: reused.delivered,
            returned: reused.returned,
            reports: reused.reports,
            successRate: reused.successRate,
            couriers: reused.couriers,
            // Keep the original time so "Checked … ago" stays honest and reuse cannot chain.
            checkedAt: reused.checkedAt,
            attempts,
            lastError: null,
          });
        }
      }

      const outcome = await this.provider.check(phone);
      if (outcome.ok) {
        const { result } = outcome;
        return await this.repo.save(orderId, {
          status: 'done',
          provider: result.provider,
          totalParcels: result.totalParcels,
          delivered: result.delivered,
          returned: result.returned,
          reports: result.reports,
          successRate: result.successRate === null ? null : result.successRate.toFixed(2),
          couriers: result.couriers,
          checkedAt: new Date(),
          attempts,
          lastError: null,
        });
      }

      return await this.repo.save(orderId, {
        status: 'failed',
        // A failure that cannot fix itself (bad key, bad number) gets no automatic retries.
        attempts: outcome.retryable ? attempts : Math.max(attempts, MAX_AUTO_ATTEMPTS),
        lastError: outcome.reason.slice(0, MAX_ERROR_LENGTH),
      });
    } catch (error) {
      this.logger.error(`Fraud check for order ${orderId} failed: ${describe(error)}`);
      return this.repo.save(orderId, { status: 'failed', attempts, lastError: 'Unexpected error' });
    }
  }

  /**
   * Starts a check in the background. On Vercel `waitUntil` keeps the function alive until it
   * ends; elsewhere it is a no-op and the promise simply runs in the long-lived process.
   * Never throws and never delays the caller.
   */
  scheduleForOrder(orderId: string): void {
    try {
      const task = this.runCheck(orderId).then(
        () => undefined,
        (error: unknown) => {
          this.logger.error(`Fraud check for order ${orderId} crashed: ${describe(error)}`);
        },
      );
      waitUntil(task);
    } catch (error) {
      this.logger.error(`Could not schedule fraud check for ${orderId}: ${describe(error)}`);
    }
  }

  /**
   * Catch-up for checks a killed function or an outage left behind: re-runs `pending` rows older
   * than 2 min and `failed` rows with attempts left, at most 5. A "Quota used up" failure waits
   * for the next daily reset. Returns the order ids it scheduled.
   */
  async requeueStale(orderIds: string[]): Promise<string[]> {
    if (orderIds.length === 0 || !this.provider.isConfigured()) return [];

    const rows = await this.repo.findByOrderIds(orderIds);
    const now = Date.now();
    const reset = lastQuotaReset(new Date(now)).getTime();
    const isDue = (row: FraudCheckRow): boolean => {
      if (row.status === 'pending') return row.updatedAt.getTime() < now - PENDING_STALE_MS;
      if (row.status !== 'failed' || row.attempts >= MAX_AUTO_ATTEMPTS) return false;
      return row.lastError !== QUOTA_USED_UP || row.updatedAt.getTime() < reset;
    };

    const due = rows
      .filter(isDue)
      .slice(0, MAX_REQUEUE)
      .map((row) => row.orderId);
    for (const orderId of due) this.scheduleForOrder(orderId);
    return due;
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
