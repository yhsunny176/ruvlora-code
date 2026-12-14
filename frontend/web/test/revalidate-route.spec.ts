import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const revalidateTag = vi.fn();
vi.mock('next/cache', () => ({ revalidateTag: (...args: unknown[]) => revalidateTag(...args) }));

import { POST, isAllowedRevalidationTag } from '@/app/api/revalidate/route';

const SECRET = 'a'.repeat(32);
const call = (query: string, headers: Record<string, string> = {}) =>
  POST(new Request(`http://localhost:3000/api/revalidate${query}`, { method: 'POST', headers }));

describe('POST /api/revalidate', () => {
  beforeEach(() => {
    vi.stubEnv('REVALIDATE_SECRET', SECRET);
    revalidateTag.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('expires an allowed tag immediately when the header secret matches', async () => {
    const res = await call('?tag=products', { 'x-revalidate-secret': SECRET });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revalidated: true, tag: 'products' });
    expect(revalidateTag).toHaveBeenCalledWith('products', { expire: 0 });
  });

  it('rejects a missing or wrong secret, and secrets sent in the query string', async () => {
    expect((await call('?tag=products')).status).toBe(401);
    expect((await call('?tag=products', { 'x-revalidate-secret': 'b'.repeat(32) })).status).toBe(
      401,
    );
    expect((await call(`?tag=products&secret=${SECRET}`)).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('refuses everything when no secret is configured', async () => {
    vi.stubEnv('REVALIDATE_SECRET', '');
    expect((await call('?tag=products', { 'x-revalidate-secret': '' })).status).toBe(401);
  });

  it('rejects unknown tags', async () => {
    const res = await call('?tag=everything', { 'x-revalidate-secret': SECRET });
    expect(res.status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('allows only catalog tags', () => {
    expect(isAllowedRevalidationTag('products')).toBe(true);
    expect(isAllowedRevalidationTag('brands')).toBe(true);
    expect(isAllowedRevalidationTag('banners')).toBe(true);
    expect(isAllowedRevalidationTag('site-settings')).toBe(true);
    expect(isAllowedRevalidationTag('reviews')).toBe(true);
    expect(isAllowedRevalidationTag('product:rayhaan-lion')).toBe(true);
    expect(isAllowedRevalidationTag('product:../x')).toBe(false);
    expect(isAllowedRevalidationTag('page:refund-returns')).toBe(true);
    expect(isAllowedRevalidationTag('page:Bad Slug')).toBe(false);
    expect(isAllowedRevalidationTag(null)).toBe(false);
  });
});
