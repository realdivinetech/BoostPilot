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
      .select('id, status, user_id, service_id, quantity, charge, remaining, start_count, services(name)')
      .eq('id', id)
      .single();

    if (orderError || !order) throw new Error('Order not found');

    // Only update if status changed
    if (order.status === status) return { success: true, message: 'Status already up to date' };

    // Use atomic RPC for status update and refund
    let refundAmount = 0;
    if (['failed', 'cancelled', 'refunded', 'partial'].includes(status)) {
      if (status === 'partial' && order.remaining !== undefined && order.quantity > 0) {
        const unitPrice = Number(order.charge || 0) / order.quantity;
        refundAmount = Math.floor(order.remaining * unitPrice * 100) / 100;
      } else {
        refundAmount = Number(order.charge || 0);
      }
    }

    const { error: rpcError } = await supabase.rpc('sync_order_status', {
      p_order_id: id,
      p_new_status: status,
      p_remains: order.remaining,
      p_start_count: order.start_count,
      p_refund_amount: refundAmount,
      p_refund_reason: `Manual Status Override: ${status}`,
      p_is_manual_override: true
    });

    if (rpcError) throw rpcError;

    // Log the change for auditing is now handled by the RPC or can be kept here for admin tracking
    // The RPC doesn't currently log to order_audit_logs, so we keep this part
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
