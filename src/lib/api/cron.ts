import { NextResponse } from 'next/server';

/**
 * Fail-closed authentication for cron / scheduled endpoints.
 *
 * Every scheduled route MUST use this helper. The previous behaviour — only
 * checking the header when `CRON_SECRET` happened to be set — meant that
 * forgetting to set the variable silently disabled authentication instead of
 * disabling the route.
 */
export function requireCronAuth(req: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return NextResponse.json(
      { error: 'Server configuration error: CRON_SECRET is not set.' },
      { status: 503 },
    );
  }

  const authorization = req.headers.get('authorization') ?? '';
  const bearer = authorization.toLowerCase().startsWith('bearer ')
    ? authorization.slice(7).trim()
    : '';
  const headerSecret = req.headers.get('x-cron-secret') ?? '';
  const url = new URL(req.url);
  const querySecret = url.searchParams.get('secret') ?? '';

  const provided = bearer || headerSecret || querySecret;
  if (!provided || !timingSafeEqual(provided, secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return null;
}

/** Constant-time comparison so the secret cannot be recovered by timing. */
function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);

  if (left.length !== right.length) {
    // Still walk the longer buffer so the failure path costs the same order.
    let acc = left.length ^ right.length;
    const max = Math.max(left.length, right.length);
    for (let i = 0; i < max; i++) {
      acc |= (left[i % (left.length || 1)] ?? 0) ^ (right[i % (right.length || 1)] ?? 0);
    }
    return acc === 0;
  }

  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left[i] ^ right[i];
  }
  return diff === 0;
}
