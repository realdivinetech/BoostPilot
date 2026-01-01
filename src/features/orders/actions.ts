'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';
import { sendTelegramMessage } from '@/lib/telegram';

export async function updateOrderStatus(id: string, status: string) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'orders')) throw new Error('Unauthorized');

    const supabase = createClient();
    
    // Get order and user details first
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, status, user_id, service_id, quantity, services(name)')
      .eq('id', id)
      .single();

    if (orderError || !order) throw new Error('Order not found');

    // Only update if status changed
    if (order.status === status) return { success: true, message: 'Status already up to date' };

    // Update order status and set manual override flag
    const { error } = await supabase
      .from('orders')
      .update({ 
        status, 
        is_manual_override: true 
      })
      .eq('id', id);

    if (error) throw error;

    // Handle Refund if failed, cancelled, or partial
    if (['failed', 'cancelled', 'refunded', 'partial'].includes(status)) {
      const { data: orderDetails } = await supabase
        .from('orders')
        .select('charge, quantity, delivered, remaining, currency')
        .eq('id', id)
        .single();

      if (orderDetails) {
        let refundAmount = orderDetails.charge;
        
        if (status === 'partial' && orderDetails.remaining !== undefined && orderDetails.quantity > 0) {
          const unitPrice = Number(orderDetails.charge) / orderDetails.quantity;
          refundAmount = Math.floor(orderDetails.remaining * unitPrice * 100) / 100;
        }

        if (refundAmount > 0) {
          await supabase.rpc('increment_balance', { 
            p_user_id: order.user_id, 
            p_amount: refundAmount 
          });
          
          await supabase.from('transactions').insert({
            user_id: order.user_id,
            type: 'refund',
            amount: refundAmount,
            currency: orderDetails.currency,
            status: 'success',
            metadata: { 
              order_id: order.id, 
              reason: `Manual Status Override: ${status}`,
              original_charge: orderDetails.charge,
              quantity: orderDetails.quantity
            }
          });
        }
      }
    }

    // Log the change for auditing
    await supabase.from('order_audit_logs').insert({
      order_id: id,
      admin_id: (await supabase.auth.getUser()).data.user?.id,
      old_status: order.status,
      new_status: status,
      reason: 'Manual status override via admin dashboard'
    });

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
          'in_progress': '🔄',
          'completed': '✅',
          'partial': '⚠️',
          'cancelled': '🚫',
          'refilling': '♻️',
          'refunded': '↩️',
          'failed': '❌'
        }[status] || '❓';

        const text = status === 'completed' 
          ? `🎉 **Order Completed!**\n\n` +
            `Your order for **${serviceName}** is now finished.\n\n` +
            `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
            `🔢 Qty: ${(order as any).quantity || 'N/A'}\n` +
            `✅ Status: COMPLETED\n\n` +
            `Thank you for choosing BoostPilot! 🚀`
          : `📦 **Order Status Update**\n\n` +
            `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
            `🛒 Service: ${serviceName}\n` +
            `Status: ${statusEmoji} ${status.toUpperCase()}\n\n` +
            `Check details in the Mini App!`;

        await sendTelegramMessage(user.telegram_id, text);

        // Also insert into notifications table
        await supabase.from('notifications').insert({
          user_id: order.user_id,
          type: 'order_status',
          payload: {
            order_id: order.id,
            status: status,
            service_name: serviceName
          },
          status: 'sent'
        });
      }
    } catch (notificationError) {
      console.error('Failed to send order notification:', notificationError);
      // Don't fail the status update if notification fails
    }

    revalidatePath('/admin/orders');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to update order status:', error);
    return { success: false, error: error.message || 'Unknown error occurred' };
  }
}
