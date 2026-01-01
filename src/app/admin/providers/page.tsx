import { createClient } from '@/lib/supabase/server';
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
  const { data: providers } = await supabase.from('providers').select('*').order('id', { ascending: true });

  return (
    <div className="container mx-auto py-10">
      <ProvidersClient initialProviders={providers || []} />
    </div>
  );
}
