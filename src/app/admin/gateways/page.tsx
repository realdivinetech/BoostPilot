import { getAdminContext, canAccess } from '@/lib/auth';
import GatewaysClient from '@/features/admin/components/gateways-client';

export const dynamic = 'force-dynamic';

export default async function GatewaysPage() {
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'gateways')) {
      return (
        <div className="container mx-auto py-10">
          <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
          <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
        </div>
      );
    }

  const { data: settings } = await adminSupabase
    .from('settings')
    .select('value')
    .eq('key', 'gateways')
    .maybeSingle();

  const initialConfig = settings?.value || {
    heleket: {
      enabled: true,
      name: 'Heleket Pay',
      config: {}
    }
  };

  return <GatewaysClient initialConfig={initialConfig} />;
}
