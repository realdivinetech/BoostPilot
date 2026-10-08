'use server';

import { getAdminContext, canAccess } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';

// ============================================
// Gateway Management Actions
// ============================================

export async function getGatewayStatus() {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();
    
    const { data, error } = await adminClient
      .from('gateway_status_view')
      .select('*')
      .order('display_order');

    if (error) throw error;

    return {
      success: true,
      gateways: data || [],
    };
  } catch (error) {
    console.error('Error fetching gateway status:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch gateways',
    };
  }
}

export async function updateGatewayStatus(
  gatewayId: string,
  newStatus: 'enabled' | 'disabled' | 'maintenance' | 'beta',
  reason?: string
) {
  try {
    const { user, role } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();

    // Use the stored procedure to update status and log it
    const { data, error } = await adminClient.rpc('update_gateway_status', {
      p_gateway_id: gatewayId,
      p_new_status: newStatus,
      p_reason: reason || `Status changed to ${newStatus} by admin`,
      p_admin_id: user?.id ?? null,
    });

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;
    if (!result?.success) {
      throw new Error(result?.message || 'Gateway status update was rejected');
    }

    return {
      success: true,
      message: `Gateway status updated to ${newStatus}`,
    };
  } catch (error) {
    console.error('Error updating gateway status:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update gateway',
    };
  }
}

export async function updateGatewayFees(
  gatewayId: string,
  feePercentage: number,
  fixedFeeCents?: number,
  reason?: string
) {
  try {
    const { user, role } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    if (feePercentage < 0 || feePercentage > 100) {
      throw new Error('Fee percentage must be between 0 and 100');
    }

    const adminClient = createAdminClient();

    const { data, error } = await adminClient.rpc('update_gateway_fees', {
      p_gateway_id: gatewayId,
      p_fee_percentage: feePercentage,
      p_fixed_fee_cents: fixedFeeCents || null,
      p_reason: reason || `Fees updated by admin`,
      p_admin_id: user?.id ?? null,
    });

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;
    if (!result?.success) {
      throw new Error(result?.message || 'Gateway fee update was rejected');
    }

    return {
      success: true,
      message: 'Gateway fees updated',
    };
  } catch (error) {
    console.error('Error updating gateway fees:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update fees',
    };
  }
}

export async function updateGatewayDepositLimits(
  gatewayId: string,
  minAmount: number,
  maxAmount: number,
  currency: string
) {
  try {
    const { role, user } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    if (minAmount < 0 || maxAmount < 0) {
      throw new Error('Deposit limits cannot be negative');
    }
    
    if (minAmount > maxAmount) {
      throw new Error('Minimum deposit cannot be greater than maximum deposit');
    }

    // Use admin client to bypass RLS for settings table
    const adminClient = createAdminClient();

    // 0. Get the gateway name first (e.g., 'heleket') because settings uses names, not UUIDs
    const { data: gatewayData, error: gatewayError } = await adminClient
      .from('payment_gateways')
      .select('name')
      .eq('id', gatewayId)
      .single();

    if (gatewayError) throw gatewayError;
    const gatewayName = gatewayData.name;

    // 1. Update the settings table JSON (Source of truth for Bot/MiniApp)
    const { data: settingsRes, error: fetchError } = await adminClient
      .from('settings')
      .select('value')
      .eq('key', 'gateways')
      .maybeSingle();

    if (fetchError) throw fetchError;

    const gatewaysConfig = settingsRes?.value || {};
    const config = gatewaysConfig[gatewayName] || {};

    gatewaysConfig[gatewayName] = {
      ...config,
      min_deposit: minAmount,
      max_deposit: maxAmount,
      limit_currency: currency,
    };

    const { error: updateError } = await adminClient
      .from('settings')
      .upsert({ 
        key: 'gateways', 
        value: gatewaysConfig,
        description: 'Payment gateway configurations and toggles' 
      }, { onConflict: 'key' });

    if (updateError) throw updateError;

    // 2. Also update the payment_gateways table (Source of truth for Admin Dashboard)
    // Convert dollars to cents for the table
    const { error: pgUpdateError } = await adminClient
      .from('payment_gateways')
      .update({
        min_transaction_cents: Math.round(minAmount * 100),
        max_transaction_cents: Math.round(maxAmount * 100),
        updated_at: new Date().toISOString()
      })
      .eq('id', gatewayId);

    if (pgUpdateError) throw pgUpdateError;

    // 3. Log the change in audit log
    await adminClient
      .from('gateway_audit_log')
      .insert({
        admin_id: user?.id,
        gateway_id: gatewayId,
        action: 'limit_change',
        reason: `Deposit limits updated to ${minAmount}-${maxAmount} ${currency}`,
        new_values: {
          min_deposit: minAmount,
          max_deposit: maxAmount,
          limit_currency: currency
        }
      });
    
    return {
      success: true,
      message: 'Gateway deposit limits updated successfully',
    };
  } catch (error) {
    console.error('Error updating gateway deposit limits:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update deposit limits',
    };
  }
}

export async function updateGatewayLimits(
  gatewayId: string,
  limits: {
    dailyLimitCents?: number;
    monthlyLimitCents?: number;
    transactionLimitCents?: number;
    maxTransactionsPerHour?: number;
    maxTransactionsPerDay?: number;
  }
) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();

    const updateData: any = {};
    if (limits.dailyLimitCents) updateData.daily_limit_cents = limits.dailyLimitCents;
    if (limits.monthlyLimitCents) updateData.monthly_limit_cents = limits.monthlyLimitCents;
    if (limits.transactionLimitCents) updateData.transaction_limit_cents = limits.transactionLimitCents;
    if (limits.maxTransactionsPerHour) updateData.max_transactions_per_hour = limits.maxTransactionsPerHour;
    if (limits.maxTransactionsPerDay) updateData.max_transactions_per_day = limits.maxTransactionsPerDay;

    const { data, error } = await adminClient
      .from('gateway_limits')
      .update(updateData)
      .eq('gateway_id', gatewayId)
      .select();

    if (error) throw error;

    return {
      success: true,
      message: 'Gateway limits updated',
      limits: data?.[0],
    };
  } catch (error) {
    console.error('Error updating gateway limits:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update limits',
    };
  }
}

export async function toggleGateway(gatewayId: string, enabled: boolean) {
  try {
    const { role, user } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();

    // 0. Get the gateway name first (e.g., 'heleket')
    const { data: gatewayData, error: gatewayError } = await adminClient
      .from('payment_gateways')
      .select('name')
      .eq('id', gatewayId)
      .single();

    if (gatewayError) throw gatewayError;
    const gatewayName = gatewayData.name;

    // 1. Update the payment_gateways table
    const { data, error } = await adminClient
      .from('payment_gateways')
      .update({
        enabled,
        updated_at: new Date().toISOString(),
      })
      .eq('id', gatewayId)
      .select();

    if (error) throw error;

    // 2. Sync with settings table (Source of truth for MiniApp/Bot)
    const { data: settingsRes, error: fetchError } = await adminClient
      .from('settings')
      .select('value')
      .eq('key', 'gateways')
      .maybeSingle();

    if (!fetchError) {
      const gatewaysConfig = settingsRes?.value || {};
      if (gatewaysConfig[gatewayName]) {
        gatewaysConfig[gatewayName].enabled = enabled;
        await adminClient
          .from('settings')
          .upsert({ 
            key: 'gateways', 
            value: gatewaysConfig,
            description: 'Payment gateway configurations and toggles' 
          }, { onConflict: 'key' });
      }
    }

    // 3. Log the change
    await adminClient.from('gateway_audit_log').insert({
      admin_id: user?.id,
      gateway_id: gatewayId,
      action: enabled ? 'enable' : 'disable',
      previous_values: { enabled: !enabled },
      new_values: { enabled },
      reason: `Gateway ${enabled ? 'enabled' : 'disabled'} by admin`,
    });

    return {
      success: true,
      message: `Gateway ${enabled ? 'enabled' : 'disabled'}`,
      gateway: data?.[0],
    };
  } catch (error) {
    console.error('Error toggling gateway:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to toggle gateway',
    };
  }
}

export async function updateGatewayDescription(gatewayId: string, description: string) {
  try {
    const { role, user } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();

    // 0. Get the gateway name first (e.g., 'heleket')
    const { data: gatewayData, error: gatewayError } = await adminClient
      .from('payment_gateways')
      .select('name, description')
      .eq('id', gatewayId)
      .single();

    if (gatewayError) throw gatewayError;
    const gatewayName = gatewayData.name;
    const oldDescription = gatewayData.description;

    // 1. Update the payment_gateways table
    const { error } = await adminClient
      .from('payment_gateways')
      .update({
        description,
        updated_at: new Date().toISOString(),
      })
      .eq('id', gatewayId);

    if (error) throw error;

    // 2. Sync with settings table (Source of truth for MiniApp/Bot)
    const { data: settingsRes, error: fetchError } = await adminClient
      .from('settings')
      .select('value')
      .eq('key', 'gateways')
      .maybeSingle();

    if (!fetchError && settingsRes?.value) {
      const gatewaysConfig = settingsRes.value;
      if (gatewaysConfig[gatewayName]) {
        gatewaysConfig[gatewayName].description = description;
        await adminClient
          .from('settings')
          .upsert({ 
            key: 'gateways', 
            value: gatewaysConfig,
            description: 'Payment gateway configurations and toggles' 
          }, { onConflict: 'key' });
      }
    }

    // 3. Log the change
    await adminClient.from('gateway_audit_log').insert({
      admin_id: user?.id,
      gateway_id: gatewayId,
      action: 'config_change',
      previous_values: { description: oldDescription },
      new_values: { description },
      reason: `Gateway description updated by admin`,
    });

    return {
      success: true,
      message: 'Gateway description updated',
    };
  } catch (error) {
    console.error('Error updating gateway description:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update description',
    };
  }
}

export async function getGatewayAuditLog(gatewayId?: string, limit: number = 50) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();

    let query = adminClient
      .from('gateway_audit_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (gatewayId) {
      query = query.eq('gateway_id', gatewayId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      logs: data || [],
    };
  } catch (error) {
    console.error('Error fetching audit log:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch audit log',
    };
  }
}

export async function getGatewayDailyStats(gatewayId?: string, days: number = 30) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();

    let query = adminClient
      .from('gateway_daily_stats')
      .select('*')
      .gte('date', new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
      .order('date', { ascending: false });

    if (gatewayId) {
      query = query.eq('gateway_id', gatewayId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      stats: data || [],
    };
  } catch (error) {
    console.error('Error fetching gateway stats:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch stats',
    };
  }
}

// ============================================
// User Access Control (which gateways can user see/use)
// ============================================

export async function getActiveGatewaysForUser() {
  try {
    const adminClient = createAdminClient();

    const { data, error } = await adminClient.rpc('get_active_gateways');

    if (error) throw error;

    return {
      success: true,
      gateways: data || [],
    };
  } catch (error) {
    console.error('Error fetching active gateways:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch gateways',
      gateways: [],
    };
  }
}

export async function canUserAccessGateway(gatewayId: string): Promise<boolean> {
  try {
    const adminClient = createAdminClient();

    const { data, error } = await adminClient
      .from('payment_gateways')
      .select('enabled, show_in_ui')
      .eq('id', gatewayId)
      .single();

    if (error || !data) return false;

    return data.enabled && data.show_in_ui;
  } catch (error) {
    console.error('Error checking gateway access:', error);
    return false;
  }
}

// ============================================
// Quick Configuration Presets
// ============================================

export async function setupGatewayPreset(preset: 'heleket-only' | 'ton-only' | 'crypto-all' | 'heleket-ton' | 'standard') {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'gateway-management')) {
      throw new Error('Unauthorized');
    }

    const adminClient = createAdminClient();

    // Define presets
    const presets: Record<string, Record<string, { enabled: boolean; show_in_ui: boolean }>> = {
      'heleket-only': {
        heleket: { enabled: true, show_in_ui: true },
        ton: { enabled: false, show_in_ui: false },
        ethereum: { enabled: false, show_in_ui: false },
        polygon: { enabled: false, show_in_ui: false },
        bsc: { enabled: false, show_in_ui: false },
        solana: { enabled: false, show_in_ui: false },
      },
      'ton-only': {
        heleket: { enabled: false, show_in_ui: false },
        ton: { enabled: true, show_in_ui: true },
        ethereum: { enabled: false, show_in_ui: false },
        polygon: { enabled: false, show_in_ui: false },
        bsc: { enabled: false, show_in_ui: false },
        solana: { enabled: false, show_in_ui: false },
      },
      'heleket-ton': {
        heleket: { enabled: true, show_in_ui: true },
        ton: { enabled: true, show_in_ui: true },
        ethereum: { enabled: false, show_in_ui: false },
        polygon: { enabled: false, show_in_ui: false },
        bsc: { enabled: false, show_in_ui: false },
        solana: { enabled: false, show_in_ui: false },
      },
      'crypto-all': {
        heleket: { enabled: false, show_in_ui: false },
        ton: { enabled: true, show_in_ui: true },
        ethereum: { enabled: true, show_in_ui: true },
        polygon: { enabled: true, show_in_ui: true },
        bsc: { enabled: true, show_in_ui: true },
        solana: { enabled: true, show_in_ui: true },
      },
      'standard': {
        heleket: { enabled: true, show_in_ui: true },
        ton: { enabled: true, show_in_ui: true },
        ethereum: { enabled: true, show_in_ui: true },
        polygon: { enabled: true, show_in_ui: true },
        bsc: { enabled: false, show_in_ui: false },
        solana: { enabled: false, show_in_ui: false },
      },
    };

    const config = presets[preset];
    if (!config) {
      throw new Error(`Unknown preset: ${preset}`);
    }

    // Update all gateways according to preset
    for (const [name, settings] of Object.entries(config)) {
      const { error } = await adminClient
        .from('payment_gateways')
        .update(settings)
        .eq('name', name);

      if (error) throw error;
    }

    return {
      success: true,
      message: `Gateway preset "${preset}" applied successfully`,
    };
  } catch (error) {
    console.error('Error applying preset:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to apply preset',
    };
  }
}
