import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

import UsersClient from '@/features/users/components/users-client';

export default async function UsersPage() {
  const supabase = createClient();
  const { user, role } = await getAdminContext();
  if (!user || !canAccess(role, 'users')) {
    return (
      <div className="container mx-auto py-10">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }
  const creatorId = '7082006016';
  let { data: users, error } = await supabase.from('users')
    .select('*')
    .neq('id', creatorId)
    .neq('telegram_id', parseInt(creatorId))
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Database error fetching users:', error);
    if (role === 'owner') {
      const { data: adminUsers, error: adminError } = await createAdminClient()
        .from('users')
        .select('*')
        .neq('id', creatorId)
        .neq('telegram_id', parseInt(creatorId))
        .order('created_at', { ascending: false });
      
      if (adminError) {
        console.error('Admin client also failed to fetch users:', adminError);
      } else {
        users = adminUsers;
      }
    }
  }
  let { data: fxRates, error: fxError } = await supabase.from('fx_rates').select('*');
  if (fxError && role === 'owner') {
    const { data: adminFx } = await createAdminClient().from('fx_rates').select('*');
    fxRates = adminFx;
  }

  return <UsersClient initialUsers={users || []} fxRates={fxRates || []} />;
}
