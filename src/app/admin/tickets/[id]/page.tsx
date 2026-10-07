import { getAdminContext, canAccess } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import TicketDetail from '@/features/tickets/components/TicketDetail';

function TicketLoadError() {
  return (
    <div className="container mx-auto py-10">
      <div className="bg-destructive/10 border border-destructive/20 p-6 rounded-2xl text-center max-w-lg mx-auto">
        <h1 className="text-xl font-black text-destructive uppercase tracking-tight mb-2">Error Loading Ticket</h1>
        <p className="text-sm text-muted-foreground mb-4">Something went wrong while loading the ticket details.</p>
        <Link
          href="/admin/tickets"
          className="inline-block px-4 py-2 bg-destructive text-white rounded-xl text-xs font-black uppercase tracking-widest"
        >
          Back to Tickets
        </Link>
      </div>
    </div>
  );
}

function isControlFlow(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === 'string' && digest.startsWith('NEXT_');
}

type LoadOutcome =
  | { kind: 'ok'; ticket: any }
  | { kind: 'missing' }
  | { kind: 'failed' };

async function loadTicket(id: string): Promise<LoadOutcome> {
  try {
    const adminSupabase = createAdminClient();
    const { role, user } = await getAdminContext();

    if (!user) {
      redirect('/login');
    }
    if (!canAccess(role, 'tickets')) {
      redirect('/access-denied');
    }

    const { data: ticket, error } = await adminSupabase
      .from('tickets')
      .select('*, users(username, telegram_id), ticket_messages(*)')
      .eq('id', id)
      .maybeSingle();

    if (!ticket) {
      if (error) console.error('Ticket fetch error:', error);
      return { kind: 'missing' };
    }

    if (ticket.ticket_messages) {
      ticket.ticket_messages.sort(
        (a: { created_at: string }, b: { created_at: string }) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
    }

    return { kind: 'ok', ticket };
  } catch (error) {
    // redirect() / notFound() throw control-flow errors; never swallow them.
    if (isControlFlow(error)) throw error;
    console.error('Failed to load ticket:', error);
    return { kind: 'failed' };
  }
}

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const outcome = await loadTicket(id);

  if (outcome.kind === 'failed') return <TicketLoadError />;
  if (outcome.kind === 'missing') notFound();

  return <TicketDetail ticket={outcome.ticket} />;
}
