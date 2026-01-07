import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

import ProvidersClient from '@/features/providers/components/providers-client';

export default async function ProvidersPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'providers')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }
  let { data: providers, error } = await supabase
    .from('providers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Database error fetching providers:', error);
    if (role === 'owner') {
      const { data: adminProviders, error: adminError } = await createAdminClient()
        .from('providers')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (adminError) {
        console.error('Admin client also failed to fetch providers:', adminError);
      } else {
        providers = adminProviders;
      }
    }
  }

  return (
    <div className="container mx-auto py-10">
      <ProvidersClient initialProviders={providers || []} role={role} />
    </div>
  );
}
