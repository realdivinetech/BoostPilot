'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/utils/auth';
import { sendTelegramMessage } from '@/lib/telegram';

export async function updateOrderStatus(id: string, status: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'orders')) throw new Error('Unauthorized');

  const supabase = createClient();
  
  // Get order and user details first
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, status, user_id, service_id, services(name)')
    .eq('id', id)
    .single();

  if (orderError || !order) throw new Error('Order not found');

  // Only update if status changed
  if (order.status === status) return;

  const { error } = await supabase.from('orders').update({ status }).eq('id', id);
  if (error) throw error;

  // Send notification to user
  try {
    const { data: user } = await supabase
      .from('users')
      .select('telegram_id')
      .eq('id', order.user_id)
      .single();

    if (user?.telegram_id) {
      const serviceName = (order.services as any)?.name || `Service #${order.service_id}`;
      const statusEmoji = {
        'pending': '⏳',
        'processing': '⚙️',
        'complete': '✅',
        'partial': '⚠️',
        'cancelled': '🚫',
        'refunded': '↩️',
        'failed': '❌'
      }[status] || '❓';

      const text = `📦 **Order Status Update**\n\n` +
                   `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
                   `🛒 Service: ${serviceName}\n` +
                   `Status: ${statusEmoji} ${status.toUpperCase()}\n\n` +
                   `Check details in the Mini App!`;

      await sendTelegramMessage(user.telegram_id, text);
    }
  } catch (notificationError) {
    console.error('Failed to send order notification:', notificationError);
    // Don't fail the status update if notification fails
  }

  revalidatePath('/admin/orders');
}
