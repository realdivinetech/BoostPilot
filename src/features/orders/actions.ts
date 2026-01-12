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

    revalidatePath('/admin/orders');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to update order status:', error);
    return { success: false, error: error.message || 'Unknown error occurred' };
  }
}
