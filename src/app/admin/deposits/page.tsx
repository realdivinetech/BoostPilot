import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import DepositsClient from '@/features/admin/components/deposits-client';

export const dynamic = 'force-dynamic';

export default async function DepositsPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'deposits')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  // Use admin client for fetching to ensure full visibility of all user transactions
  const adminClient = createAdminClient();
  const { data: txs, error } = await adminClient
    .from('transactions')
    .select(`
      id, 
      user_id, 
      amount, 
      currency, 
      reference, 
      status, 
      created_at, 
      metadata, 
      users (
        username,
        first_name,
        last_name,
        telegram_id,
        balance,
        total_spent_usd,
        loyalty_tier
      )
    `)
    .eq('type', 'add_fund')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[Admin Deposits] Error fetching transactions:', error);
  }

  return (
    <AdminPageShell
      title="Deposits"
      subtitle="View and manage user deposit transactions."
    >
      <DepositsClient initialTransactions={txs || []} />
    </AdminPageShell>
  );
}
