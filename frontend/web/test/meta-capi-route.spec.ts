import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('server-only', () => ({}));

import { POST } from '@/app/api/meta/capi/route';
import { requestUserData } from '@/lib/meta/capi-server';

const uuid = '123e4567-e89b-42d3-a456-426614174000';
const TOKEN = 'x'.repeat(24);
const fetchMock = vi.fn();

function call(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new NextRequest('https://ruvlora.com/api/meta/capi', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://ruvlora.com',
        'user-agent': 'TestUA/1.0',
        'x-forwarded-for': '203.0.113.9, 10.0.0.1',
        cookie: '_fbp=fb.1.1700000000000.123; _fbc=fb.1.1700000000000.abc',
        ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
}

const event = {
  event_name: 'ViewContent',
  event_id: `vc_${uuid}`,
  event_source_url: 'https://ruvlora.com/product/oud',
  custom_data: { currency: 'BDT', value: 2500, content_type: 'product', content_ids: [uuid] },
};

describe('POST /api/meta/capi', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'true');
    vi.stubEnv('NEXT_PUBLIC_META_PIXEL_ID', '1234567890');
    vi.stubEnv('META_CAPI_ACCESS_TOKEN', TOKEN);
    vi.stubEnv('META_GRAPH_API_VERSION', 'v26.0');
    vi.stubEnv('META_TEST_EVENT_CODE', '');
    fetchMock.mockReset().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('forwards a valid event to the Graph API with request user data', async () => {
    const res = await call(event);
    expect(res.status).toBe(202);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v26.0/1234567890/events');
    expect(url).not.toContain(TOKEN);
    const sent = JSON.parse(String(init.body));
    expect(sent.access_token).toBe(TOKEN);
    expect(sent.test_event_code).toBeUndefined();
    expect(sent.data[0]).toMatchObject({
      event_name: 'ViewContent',
      event_id: `vc_${uuid}`,
      action_source: 'website',
      event_source_url: 'https://ruvlora.com/product/oud',
      user_data: {
        client_ip_address: '203.0.113.9',
        client_user_agent: 'TestUA/1.0',
        fbp: 'fb.1.1700000000000.123',
        fbc: 'fb.1.1700000000000.abc',
      },
      custom_data: event.custom_data,
    });
    expect(typeof sent.data[0].event_time).toBe('number');
  });

  it('adds test_event_code only when set', async () => {
    vi.stubEnv('META_TEST_EVENT_CODE', 'TEST123');
    await call(event);
    const sent = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(sent.test_event_code).toBe('TEST123');
  });

  it('rejects Purchase with 403 and never calls Meta', async () => {
    const res = await call({ ...event, event_name: 'Purchase', event_id: 'purchase_R-1001' });
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects cross-site and missing origins', async () => {
    expect((await call(event, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await call(event, { origin: '' })).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON and invalid payloads with 400', async () => {
    expect((await call('{not json')).status).toBe(400);
    expect((await call({ ...event, event_id: 'vc_1' })).status).toBe(400);
    expect((await call({ ...event, user_data: { em: 'a@b.c' } })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects bodies over 8 KB with 413', async () => {
    const res = await call({ ...event, pad: 'x'.repeat(9000) });
    expect(res.status).toBe(413);
  });

  it('does nothing when tracking is off or not configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'false');
    expect((await call(event)).status).toBe(204);
    vi.stubEnv('NEXT_PUBLIC_META_TRACKING_ENABLED', 'true');
    vi.stubEnv('META_CAPI_ACCESS_TOKEN', '');
    expect((await call(event)).status).toBe(204);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('still answers 202 when Meta fails or times out', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    expect((await call(event)).status).toBe(202);
    fetchMock.mockResolvedValueOnce(new Response('bad', { status: 400 }));
    expect((await call(event)).status).toBe(202);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(TOKEN);
    warn.mockRestore();
  });
});

describe('requestUserData', () => {
  const req = (headers: Record<string, string>) =>
    new NextRequest('https://ruvlora.com/', { headers });

  it('drops loopback IPs and missing cookies', () => {
    expect(requestUserData(req({ 'x-forwarded-for': '127.0.0.1' }))).toEqual({});
    expect(requestUserData(req({ 'x-real-ip': '::1' }))).toEqual({});
    expect(requestUserData(req({ 'x-real-ip': '::ffff:127.0.0.1' }))).toEqual({});
  });

  it('falls back to x-real-ip', () => {
    expect(requestUserData(req({ 'x-real-ip': '198.51.100.4' }))).toEqual({
      client_ip_address: '198.51.100.4',
    });
  });

  describe('TRUST_CF_CONNECTING_IP=true (VPS behind Cloudflare)', () => {
    beforeEach(() => vi.stubEnv('TRUST_CF_CONNECTING_IP', 'true'));
    afterEach(() => vi.unstubAllEnvs());

    it('uses cf-connecting-ip and ignores a forged X-Forwarded-For', () => {
      const headers = { 'x-forwarded-for': '1.2.3.4', 'cf-connecting-ip': '198.51.100.9' };
      expect(requestUserData(req(headers))).toEqual({ client_ip_address: '198.51.100.9' });
    });

    it('sends no IP when Cloudflare did not set one', () => {
      expect(requestUserData(req({ 'x-forwarded-for': '1.2.3.4' }))).toEqual({});
    });
  });
});
