import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();

    // First get the DB user ID from telegram_id
    const { data: user, error: userError } = await adminSupabase
      .from('users')
      .select('id')
      .eq('telegram_id', tgUser.id)
      .single();

    if (userError || !user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const { data: transactions, error } = await adminSupabase
      .from('transactions')
      .select('id, type, amount, currency, reference, status, metadata, created_at')
      .eq('user_id', user.id)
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
