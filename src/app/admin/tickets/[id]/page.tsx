import { getAdminContext, canAccess } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

import { notFound, redirect } from 'next/navigation';
import TicketDetail from '@/features/tickets/components/TicketDetail';

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const adminSupabase = createAdminClient();
    const { role, user } = await getAdminContext();

    if (!user || !canAccess(role, 'tickets')) {
      redirect('/login');
    }

    let { data: ticket, error } = await adminSupabase
      .from('tickets')
      .select('*, users(username, telegram_id), ticket_messages(*)')
      .eq('id', id)
      .maybeSingle();

    if (!ticket) {
      if (error) console.error('Ticket fetch error:', error);
      notFound();
    }

    // Sort messages by date
    if (ticket.ticket_messages) {
      ticket.ticket_messages.sort((a: any, b: any) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    }

    return <TicketDetail ticket={ticket} />;
  } catch (error) {
    console.error('Failed to render TicketPage:', error);
    return (
      <div className="container mx-auto py-10">
        <div className="bg-destructive/10 border border-destructive/20 p-6 rounded-2xl text-center max-w-lg mx-auto">
          <h1 className="text-xl font-black text-destructive uppercase tracking-tight mb-2">Error Loading Ticket</h1>
          <p className="text-sm text-muted-foreground mb-4">Something went wrong while loading the ticket details.</p>
          <a 
            href="/admin/tickets"
            className="inline-block px-4 py-2 bg-destructive text-white rounded-xl text-xs font-black uppercase tracking-widest"
          >
            Back to Tickets
          </a>
        </div>
      </div>
    );
  }
}
