import { createAdminClient } from '@/lib/supabase/admin';
import Link from 'next/link';
import { getAdminContext, canAccess } from '@/lib/auth';
import _AdminPageShell from '@/features/admin/components/AdminPageShell';
import TicketsClient from '@/features/tickets/components/TicketsClient';

export const dynamic = 'force-dynamic';

export default async function TicketsPage() {
  const adminSupabase = createAdminClient();
  const { user, role } = await getAdminContext();
  
  if (!user || !canAccess(role, 'tickets')) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-4">
        <h1 className="text-3xl font-bold mb-4">Unauthorized</h1>
        <p>Please <Link className="underline" href="/login">sign in</Link> as an admin.</p>
      </div>
    );
  }

  // Bounded fetch: this page previously pulled every ticket on every load.
  const TICKETS_FETCH_LIMIT = 1000;

  // Fetch tickets with username and message count
  let { data: tickets, error } = await adminSupabase
    .from('tickets')
    .select('*, users(username, telegram_id), ticket_messages(count)')
    .order('created_at', { ascending: false })
    .limit(TICKETS_FETCH_LIMIT);

  if (error) {
    console.error('Error fetching tickets:', error);
  }

  return (
    <TicketsClient
      initialTickets={tickets || []}
      truncated={(tickets?.length ?? 0) >= TICKETS_FETCH_LIMIT}
    />
  );
}

