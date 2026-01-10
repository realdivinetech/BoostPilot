import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

import UsersClient from '@/features/users/components/users-client';

export default async function UsersPage() {
  console.log('[UsersPage] Rendering UsersPage');
  const supabase = createClient();
  let user, role;
  try {
    const context = await getAdminContext();
    user = context.user;
    role = context.role;
    console.log('[UsersPage] Auth context:', { email: context.email, role });
  } catch (e) {
    console.error('[UsersPage] Auth error:', e);
    throw e;
  }

  if (!user || !canAccess(role, 'users')) {
    console.warn('[UsersPage] Unauthorized access');
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  console.log('[UsersPage] Fetching users, FX rates and referral stats');
  let users = [], fxRates = [], referralStats = [];
  try {
    const [usersRes, fxRes, statsRes] = await Promise.all([
      supabase.from('users').select('*').order('created_at', { ascending: false }),
      supabase.from('fx_rates').select('*'),
      supabase.from('user_referral_stats').select('*')
    ]);

    if (usersRes.error || !usersRes.data || usersRes.data.length === 0) {
      if (usersRes.error) console.error('[UsersPage] Users fetch error:', usersRes.error);
      if (role === 'owner') {
        console.log('[UsersPage] Attempting owner-level bypass for users');
        const { data: adminUsers, error: adminError } = await createAdminClient()
          .from('users')
          .select('*')
          .order('created_at', { ascending: false });
        if (adminError) console.error('[UsersPage] Admin bypass failed:', adminError);
        else users = adminUsers;
      }
    } else {
      users = usersRes.data;
    }

    if (!statsRes.data || statsRes.data.length === 0) {
      if (role === 'owner') {
        const { data: adminStats } = await createAdminClient().from('user_referral_stats').select('*');
        if (adminStats) referralStats = adminStats;
      }
    } else {
      referralStats = statsRes.data;
    }

    // Merge referral stats into users
    const usersWithStats = (users || []).map(u => {
      const stats = referralStats.find(s => s.user_id === u.id);
      return {
        ...u,
        referral_count: stats?.referral_count || 0,
        total_referral_invested_usd: stats?.total_referral_invested_usd || 0
      };
    });
    users = usersWithStats;

    if (fxRes.error || !fxRes.data || fxRes.data.length === 0) {
      if (fxRes.error) console.error('[UsersPage] FX rates fetch error:', fxRes.error);
      if (role === 'owner') {
        console.log('[UsersPage] Attempting owner-level bypass for FX');
        const { data: adminFx } = await createAdminClient().from('fx_rates').select('*');
        fxRates = adminFx;
      }
    } else {
      fxRates = fxRes.data;
    }
    console.log(`[UsersPage] Data loaded: ${users?.length || 0} users, ${fxRates?.length || 0} rates`);
  } catch (e) {
    console.error('[UsersPage] Critical data fetch error:', e);
    throw e;
  }

  return <UsersClient initialUsers={users || []} fxRates={fxRates || []} adminRole={role} />;
}
