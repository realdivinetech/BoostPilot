import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import DepositsClient from '@/features/admin/components/deposits-client';
import { TruncatedNotice } from '@/features/admin/components/TruncatedNotice';

export const dynamic = 'force-dynamic';

export default async function DepositsPage() {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'deposits')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  // Fetch all transactions (Using admin client to bypass RLS)
  const { data: txs, error } = await adminSupabase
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
    .order('created_at', { ascending: false })
    // Bounded fetch: this page previously pulled every deposit on every load.
    // Newest-first, so the window is always the most relevant.
    .limit(2000);

  if (error) {
    console.error('[Admin Deposits] Error fetching transactions:', error);
  }

  const truncated = (txs?.length ?? 0) >= 2000;

  return (
    <AdminPageShell
      title="Deposits"
      subtitle="View and manage user deposit transactions."
    >
      {truncated && <TruncatedNotice resource="deposits" loaded={txs!.length} />}
      <DepositsClient initialTransactions={txs || []} />
    </AdminPageShell>
  );
}
