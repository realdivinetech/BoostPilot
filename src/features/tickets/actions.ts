'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';
import { sendTelegramMessage } from '@/lib/telegram';

export async function replyToTicket(ticketId: string, message: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'tickets')) throw new Error('Unauthorized');

  // Validate message
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    throw new Error('Message cannot be empty');
  }
  
  const trimmedMessage = String(message).trim();
  if (trimmedMessage.length > 5000) {
    throw new Error('Message must be 5000 characters or less');
  }

  const admin = createAdminClient();
  
  // Get ticket and user details
  const { data: ticket, error: ticketError } = await admin
    .from('tickets')
    .select('id, user_id, subject')
    .eq('id', ticketId)
    .single();

  if (ticketError || !ticket) throw new Error('Ticket not found');

  // Add message
  const { error: msgError } = await admin.from('ticket_messages').insert({
    ticket_id: ticketId,
    sender: 'admin',
    message: trimmedMessage
  });
  if (msgError) throw msgError;

  // Update ticket status to pending (waiting for user)
  const { error: ticketError2 } = await admin
    .from('tickets')
    .update({ status: 'pending' })
    .eq('id', ticketId);
  if (ticketError2) throw ticketError2;

  // Send notification to user
  try {
    const { data: user } = await admin
      .from('users')
      .select('telegram_id')
      .eq('id', ticket.user_id)
      .single();

    if (user?.telegram_id) {
      const text = `🎫 **New Ticket Reply**\n\n` +
                   `Subject: ${ticket.subject}\n\n` +
                   `Message: ${trimmedMessage.length > 100 ? trimmedMessage.substring(0, 100) + '...' : trimmedMessage}\n\n` +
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

    const admin = createAdminClient();
    const { error } = await admin.from('tickets').update({ status }).eq('id', id);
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
