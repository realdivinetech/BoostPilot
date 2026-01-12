import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';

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
    
    // Validate currency against allowed list
    const allowedCurrencies = [
      'USD', 'EUR', 'GBP', 'INR', 'PKR', 'BDT', 'RUB', 'TRY', 'NGN', 'EGP', 'MYR', 'IDR', 'GHS', 'KES', 'ZAR'
    ];
    
    if (!allowedCurrencies.includes(currency)) {
      return NextResponse.json({ error: 'Invalid currency' }, { status: 400 });
    }

    const { error } = await adminSupabase
        .from('users')
        .update({ currency })
        .eq('id', user.id);

      if (error) throw error;

      // Fetch updated user with role for consistency using admin client
      const { data: updatedUser } = await adminSupabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();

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
