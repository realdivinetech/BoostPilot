import { NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/api/auth';

export async function GET(req: Request) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { data } = await adminSupabase
    .from('transactions')
    .select('id, user_id, type, amount, currency, reference, status, created_at')
    .order('created_at', { ascending: false })
    .limit(1000);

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
