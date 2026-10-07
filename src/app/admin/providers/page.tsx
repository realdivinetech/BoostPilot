import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

import ProvidersClient from '@/features/providers/components/providers-client';

export default async function ProvidersPage() {
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'providers')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }
  
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  
  const { data: providers, error: provError } = await adminSupabase
    .from('providers')
    .select('*')
    .order('created_at', { ascending: false });

  const { data: platforms, error: platError } = await adminSupabase
    .from('platforms')
    .select('*')
    .order('sort_order', { ascending: true });

  if (provError || platError) {
    console.error('Database error fetching providers or platforms:', { provError, platError });
  }

  return (
    <div className="container mx-auto py-10">
      <ProvidersClient 
        initialProviders={providers || []} 
        platforms={platforms || []}
        role={role ?? undefined} 
      />
    </div>
  );
}
