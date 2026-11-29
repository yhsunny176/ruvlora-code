import { resolvePoolMax } from '../src/database/pool-config';

describe('resolvePoolMax', () => {
  it('keeps 20 connections on a long-running server by default', () => {
    expect(resolvePoolMax({})).toBe(20);
  });

  it('uses a small pool on Vercel serverless by default', () => {
    expect(resolvePoolMax({ VERCEL: '1' })).toBe(3);
  });

  it('honours an explicit DB_POOL_MAX on any host', () => {
    expect(resolvePoolMax({ DB_POOL_MAX: '5' })).toBe(5);
    expect(resolvePoolMax({ DB_POOL_MAX: '1', VERCEL: '1' })).toBe(1);
  });

  it('ignores invalid values and falls back to the host default', () => {
    expect(resolvePoolMax({ DB_POOL_MAX: '0' })).toBe(20);
    expect(resolvePoolMax({ DB_POOL_MAX: 'abc', VERCEL: '1' })).toBe(3);
    expect(resolvePoolMax({ DB_POOL_MAX: '2.5' })).toBe(20);
    expect(resolvePoolMax({ DB_POOL_MAX: '500' })).toBe(20);
  });
});
