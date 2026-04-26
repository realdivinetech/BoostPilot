import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';
import AdminPageShell from '@/features/admin/components/AdminPageShell';
import TicketsClient from '@/features/tickets/components/TicketsClient';

export const dynamic = 'force-dynamic';

export default async function TicketsPage() {
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  
  if (!user || !canAccess(role, 'tickets')) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-4">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <a className="underline" href="/login">sign in</a> as an admin.</p>
      </div>
    );
  }

  // Fetch tickets with username and message count
  let { data: tickets, error } = await adminSupabase
    .from('tickets')
    .select('*, users(username, telegram_id), ticket_messages(count)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching tickets:', error);
  }

  return <TicketsClient initialTickets={tickets || []} />;
}

