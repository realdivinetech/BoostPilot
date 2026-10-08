'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';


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
    
    // Clamp client-supplied remains to [0, quantity]: an out-of-range value
    // would compute a refund larger than what the user was charged.
    let effectiveRemains = remains !== undefined && remains !== null
      ? Math.floor(Number(remains))
      : (order.remaining ?? 0);
    if (!Number.isFinite(effectiveRemains)) effectiveRemains = order.remaining ?? 0;
    effectiveRemains = Math.max(0, Math.min(effectiveRemains, order.quantity));

    if (status === 'partial') {
      const unitPrice = Number(order.charge || 0) / (order.quantity || 1);
      refundAmount = Math.floor(effectiveRemains * unitPrice * 100) / 100;
    } else if (['failed', 'cancelled', 'refunded'].includes(status)) {
      refundAmount = Number(order.charge || 0);
    }
    // Never refund more than the user paid for this order.
    refundAmount = Math.min(refundAmount, Number(order.charge || 0));

    const { error: rpcError } = await admin.rpc('sync_order_status', {
      p_order_id: id,
      p_new_status: status,
      p_remains: effectiveRemains,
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

    const { data: order, error: orderError } = await admin
      .from('orders')
      .select('id, status, user_id')
      .eq('id', id)
      .single();

    if (orderError || !order) throw new Error('Order not found');

    // Resubmitting an already-refunded order would re-run the order without
    // re-charging the user (refund stays credited = free service), and the
    // pending status would re-arm sync_order_status' refund branch.
    const { data: refundTxs } = await admin
      .from('transactions')
      .select('id')
      .eq('user_id', order.user_id)
      .eq('type', 'refund')
      .like('reference', `REF-${id}-%`)
      .limit(1);

    if (refundTxs && refundTxs.length > 0) {
      throw new Error('Order was already refunded — create a new order instead of resubmitting');
    }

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
