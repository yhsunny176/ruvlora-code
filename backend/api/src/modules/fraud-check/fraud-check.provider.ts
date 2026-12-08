import type { CourierCheckResult, FraudCheckProvider as ProviderName } from '@ruvlora/shared';

/**
 * A provider either answers with a normalized result or fails with a short, user-safe reason.
 * Reasons are fixed strings: they never echo response bodies, errors or the API key.
 */
export type ProviderOutcome =
  { ok: true; result: CourierCheckResult } | { ok: false; reason: string; retryable: boolean };

export interface ProviderQuota {
  /** How often the allowance resets (the SmartPOS free plan is daily). */
  period: 'day' | 'month' | null;
  total: number;
  used: number;
  remaining: number;
  resetsAt: string | null;
}

/** A courier delivery-history source. `check` and `getQuota` never throw. */
export interface FraudCheckProvider {
  readonly name: ProviderName;
  isConfigured(): boolean;
  check(phone: string): Promise<ProviderOutcome>;
  getQuota(): Promise<ProviderQuota | null>;
}

export const FRAUD_CHECK_PROVIDER = Symbol('FRAUD_CHECK_PROVIDER');

export const DEFAULT_PROVIDER_TIMEOUT_MS = 8000;

export class ProviderTimeoutError extends Error {
  constructor() {
    super('timed out');
    this.name = 'ProviderTimeoutError';
  }
}

/** `fetch` that gives up after `timeoutMs` (rejects with `ProviderTimeoutError`). */
export async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new ProviderTimeoutError()), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new ProviderTimeoutError();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
