import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import ReferralSettingsClient from '@/features/admin/components/referral-settings-client';
import { getReferralLeaderboard } from '@/features/admin/actions';

export const dynamic = 'force-dynamic';

export default async function ReferralsPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'fx')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  let { data: setting, error } = await supabase
    .from('settings')
    .select('*')
    .eq('key', 'referral_config')
    .single();

  if ((error || !setting) && role === 'owner') {
    const { data: adminSetting } = await createAdminClient()
      .from('settings')
      .select('*')
      .eq('key', 'referral_config')
      .single();
    setting = adminSetting;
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