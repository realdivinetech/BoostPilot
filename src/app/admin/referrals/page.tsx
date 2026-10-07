import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import ReferralSettingsClient from '@/features/admin/components/referral-settings-client';
import { getReferralLeaderboard } from '@/features/admin/actions';

export const dynamic = 'force-dynamic';

export default async function ReferralsPage() {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'fx')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  let { data: setting, error } = await adminSupabase
    .from('settings')
    .select('*')
    .eq('key', 'referral_config')
    .maybeSingle();

  if (error) {
    console.error('Error fetching referral config:', error);
  }

  const defaultConfig = {
    commission_pct: 10.0,
    bonus_type: 'percentage',
    bonus_value: 10.0,
    min_order_for_bonus: 0.0
  };

  const config = setting?.value || defaultConfig;
  const leaderboard = await getReferralLeaderboard(10);

  return (
    <AdminPageShell
      title="Referral Program"
      subtitle="Manage global referral bonuses and commission display settings."
    >
      <ReferralSettingsClient 
        initialConfig={config} 
        leaderboard={leaderboard || []} 
      />
    </AdminPageShell>
  );
}