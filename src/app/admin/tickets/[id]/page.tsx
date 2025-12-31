import { createClient } from '@/lib/supabase/server';
import { getAdminContext, canAccess } from '@/lib/auth';
import { notFound, redirect } from 'next/navigation';
import TicketDetail from '@/features/tickets/components/TicketDetail';

export default async function TicketPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { role, user } = await getAdminContext();

  if (!user || !canAccess(role, 'tickets')) {
    redirect('/login');
  }

  const { data: ticket, error } = await supabase
    .from('tickets')
    .select('*, users(username, telegram_id), ticket_messages(*)')
    .eq('id', params.id)
    .single();

  if (error || !ticket) {
    notFound();
  }

  // Sort messages by date
  ticket.ticket_messages.sort((a: any, b: any) => 
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  return <TicketDetail ticket={ticket} />;
}
