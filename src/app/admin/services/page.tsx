import { getAdminContext, canAccess } from '@/lib/auth';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

import ServicesClient from '@/features/services/components/services-client';

export default async function ServicesPage() {
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'services')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  let { data: services, error: servicesError } = await adminSupabase.from('services').select('*').order('id', { ascending: true });
  if (servicesError || !services || services.length === 0) {
    services = [];
  }

  let { data: providers, error: providersError } = await adminSupabase.from('providers').select('id, name, markup_pct').order('name', { ascending: true });
  if (providersError || !providers || providers.length === 0) {
    providers = [];
  }

  let { data: platforms, error: platformsError } = await adminSupabase.from('platforms').select('*').order('name', { ascending: true });
  if (platformsError || !platforms || platforms.length === 0) {
    platforms = [];
  }

  let { data: categories, error: categoriesError } = await adminSupabase.from('categories').select('*').order('name', { ascending: true });
  if (categoriesError || !categories || categories.length === 0) {
    categories = [];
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
