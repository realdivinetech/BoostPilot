import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  
  // Always use admin client for user lookup/creation
  const dbUser = await getOrCreateUser(adminSupabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  try {
    // 1. Get referral statistics - using admin client (bypassing RLS)
    const { count: refCount } = await adminSupabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('referred_by', dbUser.id);

    // Get total earnings from referrals - using admin client (bypassing RLS)
    const { data: transactions } = await adminSupabase
      .from('transactions')
      .select('amount')
      .eq('user_id', dbUser.id)
      .eq('type', 'referral_bonus')
      .eq('status', 'success');

    const totalEarnings = (transactions || []).reduce((sum, tx) => sum + (tx.amount || 0), 0);

    // 2. Generate referral link
    // We need the bot username. For now, we'll use a placeholder or try to get it from environment
    const botUsername = process.env.BOT_USERNAME || 'boost_pilotbot';
    const referralLink = `https://t.me/${botUsername}?start=${dbUser.referral_code}`;

    // 3. Get leaderboard (top 5 referrers) - using admin client because this spans all users
    const { data: leaderboardData, error: leaderboardError } = await adminSupabase
      .rpc('get_referral_leaderboard', { limit_count: 5 });

    let leaderboard = leaderboardData || [];

    // 4. Get global referral config - using admin client (bypassing RLS)
    const { data: setting } = await adminSupabase
      .from('settings')
      .select('value')
      .eq('key', 'referral_config')
      .single();

    const defaultConfig = {
      commission_pct: 10.0,
      bonus_type: 'percentage',
      bonus_value: 10.0,
      min_order_for_bonus: 0.0
    };

    return NextResponse.json({
      stats: {
        totalReferrals: refCount || 0,
        totalEarnings: totalEarnings
      },
      link: referralLink,
      leaderboard: leaderboard,
      config: setting?.value || defaultConfig
    }, {
      headers: {
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      }
    });
  } catch (error) {
    console.error('Referral data fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
