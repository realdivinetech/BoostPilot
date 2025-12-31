import { createClient } from '@/utils/supabase/server';
import { getAdminContext, canAccess } from '@/utils/auth';
import UsersClient from '@/components/users-client';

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
  const { data: users } = await supabase.from('users').select('*').order('created_at', { ascending: false });

  return (
    <div className="container mx-auto py-10">
      <UsersClient initialUsers={users || []} />
    </div>
  );
}
