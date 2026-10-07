import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
import PromotionsClient from '@/features/promotions/components/promotions-client';

export default async function PromotionsPage() {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'promotions')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  let { data: promos, error } = await adminSupabase
    .from('promos')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !promos || promos.length === 0) {
    if (error) console.error('Error fetching promotions:', error);
    promos = [];
  }

  return (
    <PromotionsClient initialPromos={promos || []} />
  );
}
