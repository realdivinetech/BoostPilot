import { createClient } from '@/lib/supabase/server';
import { getAdminContext, canAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

import ServicesClient from '@/features/services/components/services-client';

export default async function ServicesPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'services')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }
  const { data: services } = await supabase.from('services').select('*').order('id', { ascending: true });
  const { data: providers } = await supabase.from('providers').select('id, name, markup_pct').order('name', { ascending: true });
  const { data: platforms } = await supabase.from('platforms').select('*').order('name', { ascending: true });
  const { data: categories } = await supabase.from('categories').select('*').order('name', { ascending: true });

  return (
    <ServicesClient 
      initialServices={services || []} 
      providers={providers || []} 
      platforms={platforms || []}
      categories={categories || []}
    />
  );
}
