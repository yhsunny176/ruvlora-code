import type { FastifyRequest } from 'fastify';
import { clientIp, requestMeta } from '../src/common/client-ip';

const req = (headers: Record<string, string | string[]>, ip = '10.0.0.9') =>
  ({ headers, ip }) as unknown as FastifyRequest;

describe('clientIp', () => {
  it('ignores a client-sent cf-connecting-ip (no Cloudflare in front of the API)', () => {
    expect(clientIp(req({ 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' }))).toBe(
      '5.6.7.8',
    );
    expect(clientIp(req({ 'cf-connecting-ip': '1.2.3.4' }))).toBe('10.0.0.9');
  });

  it('takes the first x-forwarded-for entry, string or array', () => {
    expect(clientIp(req({ 'x-forwarded-for': ' 5.6.7.8 , 9.9.9.9' }))).toBe('5.6.7.8');
    expect(clientIp(req({ 'x-forwarded-for': ['5.6.7.8', '9.9.9.9'] }))).toBe('5.6.7.8');
  });

  it('falls back to the socket ip, then localhost', () => {
    expect(clientIp(req({}))).toBe('10.0.0.9');
    expect(clientIp(req({}, ''))).toBe('127.0.0.1');
  });
});

describe('requestMeta', () => {
  it('returns the ip and the user agent', () => {
    expect(requestMeta(req({ 'user-agent': 'UA' }))).toEqual({
      ipAddress: '10.0.0.9',
      userAgent: 'UA',
    });
  });
});

describe('clientIp with TRUST_CF_CONNECTING_IP=true (VPS: Cloudflare -> Traefik)', () => {
  beforeEach(() => (process.env['TRUST_CF_CONNECTING_IP'] = 'true'));
  afterEach(() => delete process.env['TRUST_CF_CONNECTING_IP']);

  it('uses the IP Cloudflare sets; a forged x-forwarded-for changes nothing', () => {
    expect(clientIp(req({ 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' }))).toBe(
      '1.2.3.4',
    );
    expect(clientIp(req({ 'cf-connecting-ip': ['1.2.3.4'] }))).toBe('1.2.3.4');
  });

  it('without the header (in-network call) uses the socket ip, never x-forwarded-for', () => {
    expect(clientIp(req({ 'x-forwarded-for': '5.6.7.8' }))).toBe('10.0.0.9');
    expect(clientIp(req({}, ''))).toBe('127.0.0.1');
  });
});
