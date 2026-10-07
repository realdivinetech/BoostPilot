import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import { createAdminClient } from '@/lib/supabase/admin';
import GatewaysGrid from '@/features/gateways/components/GatewaysGrid';

export const dynamic = 'force-dynamic';

export default async function GatewaysPage() {
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'gateways')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  const adminSupabase = createAdminClient();
  
  const { data: gateways, error } = await adminSupabase
    .from('gateway_status_view')
    .select('*')
    .order('display_order');

  return (
    <AdminPageShell title="Payment Gateways" subtitle="Manage payment methods and crypto networks">
      <GatewaysGrid gateways={gateways || []} error={error} />
    </AdminPageShell>
  );
}
