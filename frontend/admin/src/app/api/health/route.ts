import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Lightweight non-cached readiness probe for admin desk deployment verification.
 */
export function GET(): NextResponse {
  return NextResponse.json(
    { status: 'ok', app: 'admin' },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
