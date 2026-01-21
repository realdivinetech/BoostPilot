import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { currency } = await req.json();
    if (!currency) {
      return NextResponse.json({ error: 'Missing currency' }, { status: 400 });
    }

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    const user = await getOrCreateUser(adminSupabase, telegramUser);

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    
    // Validate currency against fx_rates table or USD
    if (currency !== 'USD') {
      const { data: fxRate, error: fxError } = await adminSupabase
        .from('fx_rates')
        .select('target_currency')
        .eq('target_currency', currency)
        .maybeSingle();

      if (fxError || !fxRate) {
        return NextResponse.json({ error: `Currency ${currency} is not currently supported for display.` }, { status: 400 });
      }
    }

    const { data: result, error: rpcError } = await adminSupabase
        .rpc('change_user_currency', {
          p_user_id: user.id,
          p_new_currency: currency
        });

      if (rpcError) throw rpcError;
      if (!result?.success) throw new Error(result?.error || 'Failed to update currency');

      const updatedUser = result.user;

      let role = null;
      if (updatedUser?.email) {
        const { data: adminData } = await adminSupabase
          .from('admin_roles')
          .select('role')
          .eq('email', updatedUser.email)
          .maybeSingle();
        
        if (adminData) {
          role = adminData.role;
        }
      }

      return NextResponse.json({ 
        success: true, 
        currency,
        user: updatedUser ? { ...updatedUser, role } : null
      });
  } catch (error: any) {
    console.error('Failed to update currency:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
