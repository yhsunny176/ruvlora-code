import { describe, expect, it } from 'vitest';
import { GET, dynamic } from '@/app/api/health/route';

describe('GET /api/health', () => {
  it('forces dynamic evaluation without static caching', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('returns HTTP 200 with ok payload and Cache-Control: no-store', async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({
      status: 'ok',
      app: 'admin',
    });
  });
});
