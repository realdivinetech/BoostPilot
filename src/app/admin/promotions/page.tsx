import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

import { getAdminContext, canAccess } from '@/lib/auth';
import PromotionsClient from '@/features/promotions/components/promotions-client';

export default async function PromotionsPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'promotions')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  let { data: promos, error } = await supabase
    .from('promos')
    .select('*')
    .order('created_at', { ascending: false });

  if ((error || !promos || promos.length === 0) && role === 'owner') {
    const { data: adminPromos } = await createAdminClient()
      .from('promos')
      .select('*')
      .order('created_at', { ascending: false });
    promos = adminPromos;
  }

  return (
    <PromotionsClient initialPromos={promos || []} />
  );
}
