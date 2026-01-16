'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

const VALID_PROMO_FIELDS = ['code', 'type', 'discount_value', 'min_order_amount', 'max_uses', 'per_user_limit', 'is_active', 'expires_at'];

function sanitizePromoData(data: any) {
  const sanitized: any = {};
  VALID_PROMO_FIELDS.forEach(field => {
    if (field in data) {
      sanitized[field] = data[field];
    }
  });
  
  // Validate required fields
  if (!sanitized.code || typeof sanitized.code !== 'string' || sanitized.code.trim().length === 0) {
    throw new Error('Promo code is required');
  }
  
  // Validate code format: alphanumeric, 3-50 chars
  const codeRegex = /^[A-Z0-9_-]{3,50}$/i;
  const trimmedCode = String(sanitized.code).trim().toUpperCase();
  if (!codeRegex.test(trimmedCode)) {
    throw new Error('Code must be 3-50 characters, alphanumeric with hyphens/underscores only');
  }
  sanitized.code = trimmedCode;
  
  // Validate type enum
  if (!sanitized.type || !['percent', 'fixed'].includes(sanitized.type)) {
    throw new Error('Type must be either "percent" or "fixed"');
  }
  
  // Validate discount value
  const discountValue = Number(sanitized.discount_value);
  if (isNaN(discountValue) || discountValue < 0 || discountValue > 100) {
    throw new Error('Discount value must be between 0 and 100');
  }
  sanitized.discount_value = discountValue;
  
  // Validate min order amount
  const minOrder = Number(sanitized.min_order_amount || 0);
  if (isNaN(minOrder) || minOrder < 0) {
    throw new Error('Minimum order amount must be >= 0');
  }
  sanitized.min_order_amount = minOrder;
  
  // Validate max uses
  if (sanitized.max_uses !== undefined && sanitized.max_uses !== null) {
    const maxUses = Number(sanitized.max_uses);
    if (isNaN(maxUses) || maxUses < 1) {
      throw new Error('Max uses must be >= 1 or null');
    }
    sanitized.max_uses = maxUses;
  } else {
    sanitized.max_uses = null;
  }
  
  // Validate per user limit
  const perUserLimit = Number(sanitized.per_user_limit || 1);
  if (isNaN(perUserLimit) || perUserLimit < 1) {
    throw new Error('Per user limit must be >= 1');
  }
  sanitized.per_user_limit = perUserLimit;
  
  // Validate expires_at
  if (sanitized.expires_at) {
    const expireDate = new Date(sanitized.expires_at);
    if (isNaN(expireDate.getTime())) {
      throw new Error('Invalid expiration date');
    }
  }
  
  return sanitized;
}

export async function createPromotion(data: any) {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'promotions')) {
      throw new Error('Unauthorized');
    }

    const sanitizedData = sanitizePromoData(data);
    
    const admin = createAdminClient();
    const { error } = await admin
      .from('promos')
      .insert([sanitizedData]);

    if (error) throw error;

    revalidatePath('/admin/promotions');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('Create Promotion Error:', error);
    return { success: false, error: error.message || 'Failed to create promotion' };
  }
}

export async function updatePromotion(code: string, data: any) {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'promotions')) {
      throw new Error('Unauthorized');
    }

    const sanitizedData = sanitizePromoData(data);
    
    const admin = createAdminClient();
    const { error } = await admin
      .from('promos')
      .update(sanitizedData)
      .eq('code', sanitizedData.code);

    if (error) throw error;

    revalidatePath('/admin/promotions');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('Update Promotion Error:', error);
    return { success: false, error: error.message || 'Failed to update promotion' };
  }
}

export async function deletePromotion(code: string) {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'promotions')) {
      throw new Error('Unauthorized');
    }

    // Validate code format before delete
    const codeRegex = /^[A-Z0-9_-]{3,50}$/i;
    const trimmedCode = String(code).trim().toUpperCase();
    if (!codeRegex.test(trimmedCode)) {
      throw new Error('Invalid promo code format');
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('promos')
      .delete()
      .eq('code', trimmedCode);

    if (error) throw error;

    revalidatePath('/admin/promotions');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('Delete Promotion Error:', error);
    return { success: false, error: error.message || 'Failed to delete promotion' };
  }
}
