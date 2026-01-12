import { getAdminContext, canAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

import ProvidersClient from '@/features/providers/components/providers-client';

export default async function ProvidersPage() {
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'providers')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }
  
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  
  const { data: providers, error } = await adminSupabase
    .from('providers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Database error fetching providers:', error);
  }

  return (
    <div className="container mx-auto py-10">
      <ProvidersClient initialProviders={providers || []} role={role} />
    </div>
  );
}
