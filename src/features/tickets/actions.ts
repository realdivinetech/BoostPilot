'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';
import { sendTelegramMessage } from '@/lib/telegram';

export async function replyToTicket(ticketId: string, message: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'tickets')) throw new Error('Unauthorized');

  const supabase = createClient();
  
  // Get ticket and user details
  const { data: ticket, error: ticketError } = await supabase
    .from('tickets')
    .select('id, user_id, subject')
    .eq('id', ticketId)
    .single();

  if (ticketError || !ticket) throw new Error('Ticket not found');

  // Add message
  const { error: msgError } = await supabase.from('ticket_messages').insert({
    ticket_id: ticketId,
    sender: 'admin',
    message
  });
  if (msgError) throw msgError;

  // Update ticket status to pending (waiting for user)
  const { error: ticketError2 } = await supabase
    .from('tickets')
    .update({ status: 'pending' })
    .eq('id', ticketId);
  if (ticketError2) throw ticketError2;

  // Send notification to user
  try {
    const { data: user } = await supabase
      .from('users')
      .select('telegram_id')
      .eq('id', ticket.user_id)
      .single();

    if (user?.telegram_id) {
      const text = `🎫 **New Ticket Reply**\n\n` +
                   `Subject: ${ticket.subject}\n\n` +
                   `Message: ${message.length > 100 ? message.substring(0, 100) + '...' : message}\n\n` +
                   `Reply back in the Mini App!`;

      await sendTelegramMessage(user.telegram_id, text);
    }
  } catch (notificationError) {
    console.error('Failed to send ticket notification:', notificationError);
  }

  revalidatePath(`/admin/tickets/${ticketId}`);
  revalidatePath('/admin/tickets');
}

export async function updateTicketStatus(id: string, status: string) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'tickets')) throw new Error('Unauthorized');

    const supabase = createClient();
    const { error } = await supabase.from('tickets').update({ status }).eq('id', id);
    if (error) throw error;

    revalidatePath(`/admin/tickets/${id}`);
    revalidatePath('/admin/tickets');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to update ticket status:', error);
    return { success: false, error: error.message || 'Unknown error occurred' };
  }
}

export async function closeTicket(id: string) {
  return updateTicketStatus(id, 'closed');
}
