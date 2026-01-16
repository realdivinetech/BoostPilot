'use server';

import crypto from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

export async function updateGatewaysConfig(config: any) {
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'gateways')) {
    console.error(`[AUDIT] Unauthorized gateway config update attempt by ${user?.email || 'unknown'}`);
    throw new Error('Unauthorized');
  }

  // Validate config structure
  if (!config || typeof config !== 'object') {
    throw new Error('Invalid gateway config: must be an object');
  }

  // Validate and sanitize each gateway config
  const sanitizedConfig: any = {};
  const VALID_CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'CHF', 'JPY', 'CNY', 'INR', 'MXN', 'BRL', 'SGD', 'HKD', 'ZAR'];
  
  for (const [id, gateway] of Object.entries(config)) {
    if (!gateway || typeof gateway !== 'object') {
      throw new Error(`Invalid gateway config for ${id}: must be an object`);
    }
    
    const gw = gateway as any;
    
    // Validate required fields
    if (typeof gw.enabled !== 'boolean') {
      throw new Error(`Invalid gateway config for ${id}: enabled must be boolean`);
    }
    if (typeof gw.name !== 'string' || gw.name.trim().length === 0) {
      throw new Error(`Invalid gateway config for ${id}: name must be non-empty string`);
    }

    // Validate and sanitize markup_pct
    let markupPct = 0;
    if (gw.markup_pct !== undefined && gw.markup_pct !== null) {
      markupPct = Number(gw.markup_pct);
      if (isNaN(markupPct) || markupPct < 0 || markupPct > 100) {
        throw new Error(`Gateway ${id}: markup percentage must be between 0 and 100`);
      }
    }

    // Validate and sanitize allowed_currencies
    let allowedCurrencies = ['USD', 'EUR', 'GBP', 'AUD', 'CAD'];
    if (gw.allowed_currencies && Array.isArray(gw.allowed_currencies)) {
      allowedCurrencies = gw.allowed_currencies
        .filter((c: any) => typeof c === 'string' && VALID_CURRENCIES.includes(c.toUpperCase()))
        .map((c: any) => c.toUpperCase());
      
      if (allowedCurrencies.length === 0) {
        throw new Error(`Gateway ${id}: must have at least one valid allowed currency`);
      }
    }

    sanitizedConfig[id] = {
      enabled: gw.enabled,
      name: String(gw.name).trim().substring(0, 100),
      markup_pct: markupPct,
      allowed_currencies: allowedCurrencies,
      config: gw.config || {}
    };
  }

  const admin = createAdminClient();
  
  // Log the change for audit trail
  const auditLog = {
    admin_email: user.email,
    action: 'update_gateways_config',
    changes: JSON.stringify(sanitizedConfig),
    timestamp: new Date().toISOString(),
    ip_address: null
  };
  
  const { error: auditError } = await admin
    .from('audit_logs')
    .insert(auditLog);
  
  if (auditError) {
    console.error('[AUDIT] Failed to log gateway config change:', auditError);
  }
  
  const { error } = await admin
    .from('settings')
    .upsert({ 
      key: 'gateways', 
      value: sanitizedConfig,
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });

  if (error) {
    console.error('Update Gateways Error:', error);
    throw new Error(error.message);
  }

  console.log(`[AUDIT] Gateway config updated by ${user.email}`);
  
  revalidatePath('/admin/gateways');
  revalidatePath('/api/miniapp/payments/gateways');
  return { success: true };
}
    .upsert({ 
      key: 'gateways', 
      value: config,
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });

  if (error) {
    console.error('Update Gateways Error:', error);
    throw new Error(error.message);
  }

  console.log(`[AUDIT] Gateway config updated by ${user.email}`);
  
  revalidatePath('/admin/gateways');
  revalidatePath('/api/miniapp/payments/gateways');
  return { success: true };
}

export async function updateReferralConfig(config: any) {
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'fx')) {
    console.error(`[AUDIT] Unauthorized referral config update attempt by ${user?.email || 'unknown'}`);
    throw new Error('Unauthorized');
  }

  // Validate config structure
  if (!config || typeof config !== 'object') {
    throw new Error('Invalid referral config: must be an object');
  }

  // Validate numeric fields
  const commission = Number(config.commission_pct);
  if (isNaN(commission) || commission < 0 || commission > 100) {
    throw new Error('Commission percentage must be between 0 and 100');
  }

  const bonusType = String(config.bonus_type || '').trim().toLowerCase();
  if (!['percentage', 'fixed'].includes(bonusType)) {
    throw new Error('Bonus type must be "percentage" or "fixed"');
  }

  const bonusValue = Number(config.bonus_value);
  if (isNaN(bonusValue) || bonusValue < 0) {
    throw new Error('Bonus value must be non-negative');
  }

  const minOrder = Number(config.min_order_for_bonus);
  if (isNaN(minOrder) || minOrder < 0) {
    throw new Error('Minimum order for bonus must be non-negative');
  }

  // Sanitized config
  const sanitizedConfig = {
    commission_pct: commission,
    bonus_type: bonusType,
    bonus_value: bonusValue,
    min_order_for_bonus: minOrder
  };

  const admin = createAdminClient();
  
  // Log the change for audit trail
  const auditLog = {
    admin_email: user.email,
    action: 'update_referral_config',
    changes: JSON.stringify(sanitizedConfig),
    timestamp: new Date().toISOString(),
    ip_address: null
  };
  
  const { error: auditError } = await admin
    .from('audit_logs')
    .insert(auditLog);
  
  if (auditError) {
    console.error('[AUDIT] Failed to log referral config change:', auditError);
  }
  
  const { error } = await admin
    .from('settings')
    .upsert({ 
      key: 'referral_config', 
      value: sanitizedConfig,
      description: 'Global referral program configuration'
    }, { onConflict: 'key' });

  if (error) {
    console.error('Update Referral Config Error:', error);
    throw new Error(error.message);
  }

  console.log(`[AUDIT] Referral config updated by ${user.email}`);
  
  revalidatePath('/admin/referrals');
  revalidatePath('/api/miniapp/user/referrals');
  return { success: true };
}

export async function checkDepositStatus(transactionId: string) {
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'deposits')) {
    throw new Error('Unauthorized');
  }

  const admin = createAdminClient();
  // Fetch transaction
  const { data: tx, error: txError } = await admin
    .from('transactions')
    .select('*')
    .eq('id', transactionId)
    .single();

  if (txError || !tx) {
    throw new Error('Transaction not found');
  }

  if (tx.status !== 'pending') {
    return { success: true, message: 'Transaction already processed', status: tx.status };
  }

  const gateway = tx.metadata?.gateway || 'heleket';
  if (gateway !== 'heleket') {
    throw new Error('Only Heleket transactions can be checked automatically');
  }

  const apiKey = process.env.HELEKET_API_KEY;
  const merchantId = process.env.HELEKET_MERCHANT_ID || process.env.HELEKET_SHOP_ID;

  if (!apiKey || !merchantId) {
    throw new Error("Heleket credentials not configured");
  }

  const invoiceId = (tx.metadata as any)?.invoice_id || tx.reference;
  const payloadToSign = { merchant_payment_uuid: invoiceId };
  const compactJson = JSON.stringify(payloadToSign);
  const signature = crypto.createHash('md5').update(Buffer.from(compactJson).toString('base64') + apiKey).digest('hex');

  const endpoints = [
    'https://api.heleket.com/v1/payment/info',
    'https://api.heleket.com/v1/payment/information'
  ];

  let lastError = null;
  let paymentInfo = null;

  for (const ep of endpoints) {
    try {
      const response = await fetch(ep, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'merchant': merchantId,
          'sign': signature
        },
        body: compactJson
      });

      if (response.ok) {
        paymentInfo = await response.json();
        break;
      } else {
        const errorBody = await response.text();
        console.error(`Heleket API error at ${ep}:`, response.status, errorBody);
        lastError = `HTTP ${response.status}: ${errorBody}`;
      }
    } catch (e: any) {
      console.error(`Heleket fetch error at ${ep}:`, e);
      lastError = e.message;
    }
  }

  if (!paymentInfo) {
    // Try fallback with order_id just in case
    try {
      const fallbackPayload = JSON.stringify({ order_id: invoiceId });
      const fallbackSign = crypto.createHash('md5').update(Buffer.from(fallbackPayload).toString('base64') + apiKey).digest('hex');
      const response = await fetch(endpoints[0], {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'merchant': merchantId,
          'sign': fallbackSign
        },
        body: fallbackPayload
      });
      if (response.ok) {
        paymentInfo = await response.json();
      }
    } catch (e) {}
  }

  if (!paymentInfo) {
    throw new Error(`Failed to fetch payment info from Heleket: ${lastError}`);
  }

  const result = paymentInfo.result || paymentInfo;
  const heleketStatus = result.status || result.payment_status;
  const isFinal = result.is_final || result.state === 2; // state 2 is usually final in some Heleket versions

  const isPaid = ['paid', 'paid_over', 'refund_paid'].includes(heleketStatus);
  const isFailed = ['fail', 'system_fail', 'refund_fail', 'cancel', 'wrong_amount'].includes(heleketStatus) || (isFinal && !isPaid);

  if (isPaid) {
    const amountUSD = parseFloat(result.payment_amount_usd || result.amount || tx.amount);
    
    // Increment balance
    const { error: rpcError } = await admin.rpc('increment_balance', {
      p_user_id: tx.user_id,
      p_amount: amountUSD
    });

    if (rpcError) throw new Error(`Credit error: ${rpcError.message}`);

    // Update transaction
    const { error: updateError } = await admin
      .from('transactions')
      .update({
        status: 'success',
        metadata: {
          ...tx.metadata,
          heleket_status: heleketStatus,
          confirmed_via: 'admin_sync',
          confirmed_at: new Date().toISOString(),
          txid: result.txid,
          network: result.network,
          address: result.address,
          payer: result.from
        }
      })
      .eq('id', transactionId);

    if (updateError) throw new Error(`Update error: ${updateError.message}`);

    revalidatePath('/admin/deposits');
    return { success: true, message: 'Payment confirmed and user credited', status: 'success' };
  } else if (isFailed) {
    await admin
      .from('transactions')
      .update({
        status: 'failed',
        metadata: { 
          ...tx.metadata, 
          heleket_status: heleketStatus, 
          is_final: true,
          failed_at: new Date().toISOString(),
          heleket_result: result
        }
      })
      .eq('id', transactionId);
    
    revalidatePath('/admin/deposits');
    return { success: true, message: `Payment failed on gateway: ${heleketStatus}`, status: 'failed' };
  }

  return { success: true, message: `Current status: ${heleketStatus}`, status: 'pending' };
}

export async function getReferralLeaderboard(limit = 10) {
  const admin = createAdminClient();
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'fx')) {
    throw new Error('Unauthorized');
  }

  const { data, error } = await admin.rpc('get_referral_leaderboard', { 
    limit_count: limit 
  });

  if (error) {
    console.error('Get Leaderboard Error:', error);
    throw new Error(error.message);
  }

  return data;
}
