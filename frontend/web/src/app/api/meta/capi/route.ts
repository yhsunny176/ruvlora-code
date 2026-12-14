import { NextResponse, type NextRequest } from 'next/server';
import { MetaBrowserEventSchema } from '@ruvlora/shared';
import { isCapiConfigured, requestUserData, sendCapiEvents } from '@/lib/meta/capi-server';

const MAX_BODY_BYTES = 8 * 1024;

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const host =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? request.nextUrl.host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // shortcut: same-origin check only, no rate limit; anyone scripting our origin can still send fake funnel events. Add a limiter if spam shows up in Events Manager.
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  // Purchase is server-authoritative: only the API sends it, from the saved order.
  if ((body as { event_name?: unknown } | null)?.event_name === 'Purchase') {
    return NextResponse.json({ error: 'Purchase is not accepted here' }, { status: 403 });
  }
  const parsed = MetaBrowserEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
  }
  if (!isCapiConfigured()) {
    return new NextResponse(null, { status: 204 });
  }

  await sendCapiEvents([
    {
      ...parsed.data,
      event_time: Math.floor(Date.now() / 1000),
      action_source: 'website',
      user_data: requestUserData(request),
    },
  ]);
  return new NextResponse(null, { status: 202 });
}
