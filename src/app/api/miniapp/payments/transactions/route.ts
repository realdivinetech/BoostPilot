import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAppAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();

    const { data: transactions, error } = await adminSupabase
      .from('transactions')
      .select('id, type, amount, currency, reference, status, metadata, created_at')
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) throw error;

    return NextResponse.json(transactions, {
      headers: {
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      }
    });
  } catch (error: any) {
    console.error('Fetch Transactions Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
