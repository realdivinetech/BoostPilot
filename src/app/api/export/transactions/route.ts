import { NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/api/auth';

export async function GET(req: Request) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response

  // Transaction export exposes user_id / reference PII for the full ledger:
  // owner, admin and finance only (viewer/analyst/support/moderator are denied).
  if (auth.role !== 'owner' && auth.role !== 'admin' && auth.role !== 'finance') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { data, error } = await adminSupabase
    .from('transactions')
    .select('id, user_id, type, amount, currency, reference, status, created_at')
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error) {
    console.error('Transaction export failed:', error);
    return NextResponse.json({ error: 'Failed to load transactions' }, { status: 500 });
  }

  const header = ['id','user_id','type','amount','currency','reference','status','created_at'].join(',');
  const rows = (data || []).map((t) =>
    [t.id, t.user_id, t.type, t.amount, t.currency, t.reference, t.status, t.created_at].join(',')
  );
  const csv = [header, ...rows].join('\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="transactions.csv"',
    },
  });
}
