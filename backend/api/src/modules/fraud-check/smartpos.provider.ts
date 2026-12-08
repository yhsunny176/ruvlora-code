import { z } from 'zod';
import {
  BangladeshPhoneRegex,
  courierSuccessRate,
  toLocalBdPhone,
  type CourierCheckRow,
} from '@ruvlora/shared';
import {
  DEFAULT_PROVIDER_TIMEOUT_MS,
  ProviderTimeoutError,
  fetchWithTimeout,
  type FraudCheckProvider,
  type ProviderOutcome,
  type ProviderQuota,
} from './fraud-check.provider';

/** SmartPOS "Free Fraud Checker": https://fraudchecker.smartposbd.com/api-docs */
const BASE_URL = 'https://fraudchecker.smartposbd.com/api/v1';

const count = z.coerce.number().int().min(0);

const CourierEntrySchema = z.object({
  status: z.boolean().optional(),
  data: z
    .object({ total: count.default(0), cancel: count.default(0), success: count.default(0) })
    .optional(),
});

const CheckResponseSchema = z.object({
  total_parcel: count,
  success_parcel: count,
  cancel_parcel: count,
  unresolved_reports: count.optional(),
  community_reports: z.array(z.unknown()).optional(),
  response: z.record(z.string(), z.unknown()).optional(),
});

const QuotaResponseSchema = z.object({
  data: z.object({
    type: z.string().optional(),
    total: count,
    used: count,
    remaining: count,
    resets_at: z.string().nullable().optional(),
  }),
});

/** `merchant_daily` -> day, `merchant_monthly` -> month. */
function quotaPeriod(type: string | undefined): ProviderQuota['period'] {
  if (!type) return null;
  if (/daily|day/i.test(type)) return 'day';
  return /monthly|month/i.test(type) ? 'month' : null;
}

const COURIER_NAMES: Record<string, string> = {
  steadfast: 'Steadfast',
  pathao: 'Pathao',
  redx: 'RedX',
  carrybee: 'CarryBee',
  paperfly: 'Paperfly',
};

function courierName(key: string): string {
  const known = COURIER_NAMES[key.toLowerCase()];
  if (known) return known;
  return key
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
    .slice(0, 50);
}

/** Per-courier rows; couriers that failed to answer (`status: false` / no data) are left out. */
function courierRows(response: Record<string, unknown> | undefined): CourierCheckRow[] {
  const rows: CourierCheckRow[] = [];
  for (const [key, value] of Object.entries(response ?? {})) {
    const entry = CourierEntrySchema.safeParse(value);
    if (!entry.success || entry.data.status === false || !entry.data.data) continue;
    const { total, cancel, success } = entry.data.data;
    rows.push({ name: courierName(key), total, delivered: success, returned: cancel });
  }
  return rows;
}

const fail = (reason: string, retryable: boolean): ProviderOutcome => ({
  ok: false,
  reason,
  retryable,
});

async function readMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: unknown; error?: unknown };
    return [body.message, body.error].filter((v) => typeof v === 'string').join(' ');
  } catch {
    return '';
  }
}

const QUOTA_WORDS = /quota|limit|credit|upgrade/i;

async function failureFor(res: Response): Promise<ProviderOutcome> {
  if (res.status >= 500) return fail(`SmartPOS server error (${res.status})`, true);
  const message = res.status === 403 || res.status === 429 ? await readMessage(res) : '';
  if (QUOTA_WORDS.test(message)) return fail('Quota used up', true);
  switch (res.status) {
    case 401:
      return fail('API key rejected', false);
    case 403:
      return fail('API key blocked (disabled or domain lock)', false);
    case 429:
      return fail('Rate limited', true);
    case 400:
    case 422:
      return fail('Phone number rejected', false);
    default:
      return fail(`SmartPOS error (${res.status})`, true);
  }
}

export interface SmartposConfig {
  apiKey: string | undefined;
  /** Sent as `X-Domain` only when the key is domain-locked in the SmartPOS dashboard. */
  domain?: string | undefined;
}

export class SmartposProvider implements FraudCheckProvider {
  readonly name = 'smartpos' as const;
  private readonly apiKey: string;
  private readonly domain: string;

  constructor(
    config: SmartposConfig,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs: number = DEFAULT_PROVIDER_TIMEOUT_MS,
  ) {
    this.apiKey = config.apiKey?.trim() ?? '';
    this.domain = config.domain?.trim() ?? '';
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private headers(): Headers {
    const headers = new Headers({
      'X-API-KEY': this.apiKey,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });
    if (this.domain) headers.set('X-Domain', this.domain);
    return headers;
  }

  async check(phone: string): Promise<ProviderOutcome> {
    if (!this.isConfigured()) return fail('No SmartPOS API key', false);
    const local = toLocalBdPhone(phone);
    if (!BangladeshPhoneRegex.test(local)) return fail('Phone number rejected', false);

    let res: Response;
    try {
      res = await fetchWithTimeout(
        this.fetchImpl,
        `${BASE_URL}/fraud-check`,
        { method: 'POST', headers: this.headers(), body: JSON.stringify({ phone: local }) },
        this.timeoutMs,
      );
    } catch (error) {
      return error instanceof ProviderTimeoutError
        ? fail('SmartPOS timed out', true)
        : fail('SmartPOS unreachable', true);
    }
    if (!res.ok) return failureFor(res);

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return fail('Unexpected SmartPOS response', true);
    }
    const parsed = CheckResponseSchema.safeParse(body);
    if (!parsed.success) return fail('Unexpected SmartPOS response', true);

    const data = parsed.data;
    return {
      ok: true,
      result: {
        provider: 'smartpos',
        totalParcels: data.total_parcel,
        delivered: data.success_parcel,
        returned: data.cancel_parcel,
        successRate: courierSuccessRate(data.success_parcel, data.total_parcel),
        reports: data.unresolved_reports ?? data.community_reports?.length ?? 0,
        couriers: courierRows(data.response),
      },
    };
  }

  async getQuota(): Promise<ProviderQuota | null> {
    if (!this.isConfigured()) return null;
    try {
      const res = await fetchWithTimeout(
        this.fetchImpl,
        `${BASE_URL}/quota`,
        { method: 'GET', headers: this.headers() },
        this.timeoutMs,
      );
      if (!res.ok) return null;
      const parsed = QuotaResponseSchema.safeParse(await res.json());
      if (!parsed.success) return null;
      const { type, total, used, remaining, resets_at } = parsed.data.data;
      return { period: quotaPeriod(type), total, used, remaining, resetsAt: resets_at ?? null };
    } catch {
      return null;
    }
  }
}
