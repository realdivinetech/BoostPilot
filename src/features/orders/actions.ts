'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';
import { sendTelegramMessage } from '@/lib/telegram';

export async function updateOrderStatus(id: string, status: string, remains?: number | null, startCount?: number | null) {
  try {
    const { user: adminUser, role } = await getAdminContext();
    if (!canAccess(role, 'orders')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    
    // Get order and user details first
    const { data: order, error: orderError } = await admin
      .from('orders')
      .select('id, status, user_id, service_id, quantity, charge, remaining, start_count, services(name)')
      .eq('id', id)
      .single();

    if (orderError || !order) throw new Error('Order not found');

    // Use atomic RPC for status update and refund
    let refundAmount = 0;
    
    // Calculate refund based on potentially NEW remains if status is partial
    const effectiveRemains = remains !== undefined ? remains : order.remaining;

    if (['failed', 'cancelled', 'refunded', 'partial'].includes(status)) {
      if (status === 'partial' && effectiveRemains !== undefined && effectiveRemains !== null && order.quantity > 0) {
        const unitPrice = Number(order.charge || 0) / order.quantity;
        refundAmount = Math.floor(Number(effectiveRemains) * unitPrice * 100) / 100;
      } else {
        refundAmount = Number(order.charge || 0);
      }
    }

    const { error: rpcError } = await admin.rpc('sync_order_status', {
      p_order_id: id,
      p_new_status: status,
      p_remains: effectiveRemains ?? order.remaining,
      p_start_count: startCount ?? order.start_count,
      p_refund_amount: refundAmount,
      p_refund_reason: `Manual Status Override: ${status}`,
      p_is_manual_override: true
    });

    if (rpcError) throw rpcError;

    // Log the change for auditing is now handled by the RPC or can be kept here for admin tracking
    // The RPC doesn't currently log to order_audit_logs, so we keep this part
    await admin.from('order_audit_logs').insert({
      order_id: id,
      admin_id: adminUser?.id,
      old_status: order.status,
      new_status: status,
      reason: 'Manual status override via admin dashboard'
    });

    revalidatePath('/admin/orders');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to update order status:', error);
    return { success: false, error: error.message || 'Unknown error occurred' };
  }
}

export async function resubmitOrder(id: string) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'orders')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    
    const { error } = await admin
      .from('orders')
      .update({ 
        status: 'pending',
        provider_order_id: null,
        error_message: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (error) throw error;

    revalidatePath('/admin/orders');
    return { success: true };
  } catch (error: any) {
    console.error('Failed to resubmit order:', error);
    return { success: false, error: error.message || 'Unknown error occurred' };
  }
}
