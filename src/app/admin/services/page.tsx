import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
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

  let { data: services, error: servicesError } = await supabase.from('services').select('*').order('id', { ascending: true });
  if ((servicesError || !services || services.length === 0) && role === 'owner') {
    const { data: adminServices } = await createAdminClient().from('services').select('*').order('id', { ascending: true });
    services = adminServices;
  }

  let { data: providers, error: providersError } = await supabase.from('providers').select('id, name, markup_pct').order('name', { ascending: true });
  if ((providersError || !providers || providers.length === 0) && role === 'owner') {
    const { data: adminProviders } = await createAdminClient().from('providers').select('id, name, markup_pct').order('name', { ascending: true });
    providers = adminProviders;
  }

  let { data: platforms, error: platformsError } = await supabase.from('platforms').select('*').order('name', { ascending: true });
  if ((platformsError || !platforms || platforms.length === 0) && role === 'owner') {
    const { data: adminPlatforms } = await createAdminClient().from('platforms').select('*').order('name', { ascending: true });
    platforms = adminPlatforms;
  }

  let { data: categories, error: categoriesError } = await supabase.from('categories').select('*').order('name', { ascending: true });
  if ((categoriesError || !categories || categories.length === 0) && role === 'owner') {
    const { data: adminCategories } = await createAdminClient().from('categories').select('*').order('name', { ascending: true });
    categories = adminCategories;
  }

  return (
    <ServicesClient 
      initialServices={services || []} 
      providers={providers || []} 
      platforms={platforms || []}
      categories={categories || []}
    />
  );
}
