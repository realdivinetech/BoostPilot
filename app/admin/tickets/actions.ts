'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/utils/auth';

export async function replyToTicket(ticketId: string, message: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'tickets')) throw new Error('Unauthorized');

  const supabase = createClient();
  
  // Add message
  const { error: msgError } = await supabase.from('ticket_messages').insert({
    ticket_id: ticketId,
    sender: 'admin',
    message
  });
  if (msgError) throw msgError;

  // Update ticket status to pending (waiting for user)
  const { error: ticketError } = await supabase
    .from('tickets')
    .update({ status: 'pending' })
    .eq('id', ticketId);
  if (ticketError) throw ticketError;

  revalidatePath(`/admin/tickets/${ticketId}`);
  revalidatePath('/admin/tickets');
}

export async function updateTicketStatus(id: string, status: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'tickets')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('tickets').update({ status }).eq('id', id);
  if (error) throw error;

  revalidatePath(`/admin/tickets/${id}`);
  revalidatePath('/admin/tickets');
}

export async function closeTicket(id: string) {
  return updateTicketStatus(id, 'closed');
}
