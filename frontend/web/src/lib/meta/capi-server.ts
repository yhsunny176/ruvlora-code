import 'server-only';
import type { NextRequest } from 'next/server';
import type { MetaCustomData } from '@ruvlora/shared';

/** Unhashed request signals. PII (em, ph, ...) is hashed in the API, which owns Purchase. */
export interface MetaRequestUserData {
  client_ip_address?: string;
  client_user_agent?: string;
  fbp?: string;
  fbc?: string;
}

export interface MetaServerEvent {
  event_name: string;
  event_id: string;
  event_time: number;
  event_source_url: string;
  action_source: 'website';
  user_data: MetaRequestUserData;
  custom_data?: MetaCustomData | undefined;
}

const LOOPBACK = /^(127\.|::1$|::ffff:127\.|localhost$)/i;

export function requestUserData(request: NextRequest): MetaRequestUserData {
  // VPS: only Cloudflare's header is trustworthy (X-Forwarded-For's first hop is client-typed).
  const ip = (
    (process.env.TRUST_CF_CONNECTING_IP === 'true'
      ? request.headers.get('cf-connecting-ip')
      : (request.headers.get('x-forwarded-for')?.split(',')[0] ??
        request.headers.get('x-real-ip'))) ?? ''
  ).trim();
  const data: MetaRequestUserData = {};
  if (ip && !LOOPBACK.test(ip)) data.client_ip_address = ip;
  const ua = request.headers.get('user-agent')?.trim();
  if (ua) data.client_user_agent = ua.slice(0, 512);
  const fbp = request.cookies.get('_fbp')?.value;
  if (fbp) data.fbp = fbp.slice(0, 256);
  const fbc = request.cookies.get('_fbc')?.value;
  if (fbc) data.fbc = fbc.slice(0, 600);
  return data;
}

function capiConfig() {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  const token = process.env.META_CAPI_ACCESS_TOKEN?.trim();
  if (process.env.NEXT_PUBLIC_META_TRACKING_ENABLED !== 'true' || !pixelId || !token) return null;
  const version = process.env.META_GRAPH_API_VERSION?.trim() || 'v26.0';
  return { pixelId, token, version, testCode: process.env.META_TEST_EVENT_CODE?.trim() };
}

export const isCapiConfigured = (): boolean => capiConfig() !== null;

/** Never throws: tracking must not break the shop. Returns whether Meta accepted the events. */
export async function sendCapiEvents(events: MetaServerEvent[]): Promise<boolean> {
  const config = capiConfig();
  if (!config) return false;
  try {
    // Token goes in the body, not the URL, so it never lands in access logs.
    const res = await fetch(
      `https://graph.facebook.com/${config.version}/${config.pixelId}/events`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          data: events,
          access_token: config.token,
          ...(config.testCode ? { test_event_code: config.testCode } : {}),
        }),
        signal: AbortSignal.timeout(4000),
        cache: 'no-store',
      },
    );
    if (!res.ok) console.warn(`[meta-capi] Graph API answered ${res.status}`);
    return res.ok;
  } catch (error) {
    console.warn('[meta-capi] request failed:', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}
