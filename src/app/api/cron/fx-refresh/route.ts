import { NextResponse } from 'next/server';
import { refreshFXRates } from '@/features/fx/actions';
import { requireCronAuth } from '@/lib/api/cron';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const auth = requireCronAuth(req);
  if (auth) return auth;

  try {
    const result = await refreshFXRates(true);
    if (result.success) {
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ success: false, error: result.error }, { status: 500 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
