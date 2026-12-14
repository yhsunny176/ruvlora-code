import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const PRODUCT_TAG = /^product:[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PAGE_TAG = /^page:[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isAllowedRevalidationTag(tag: string | null): tag is string {
  return (
    tag === 'products' ||
    tag === 'brands' ||
    tag === 'banners' ||
    tag === 'site-settings' ||
    tag === 'reviews' ||
    (tag !== null && PAGE_TAG.test(tag)) ||
    (tag !== null && PRODUCT_TAG.test(tag))
  );
}

function secretMatches(provided: string | null): boolean {
  const expected = process.env.REVALIDATE_SECRET ?? '';
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const json = (body: unknown, status: number) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * On-demand cache invalidation called by the API after catalog changes.
 * The shared secret is accepted only in the `x-revalidate-secret` header.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!secretMatches(request.headers.get('x-revalidate-secret'))) {
    return json({ revalidated: false, error: 'unauthorized' }, 401);
  }

  const tag = new URL(request.url).searchParams.get('tag');
  if (!isAllowedRevalidationTag(tag)) {
    return json({ revalidated: false, error: 'invalid_tag' }, 400);
  }

  // Expire immediately so an unpublished product disappears on the next request.
  revalidateTag(tag, { expire: 0 });
  return json({ revalidated: true, tag }, 200);
}
