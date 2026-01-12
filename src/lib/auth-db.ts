import { createAdminClient } from '@/lib/supabase/admin'
import { AdminRole } from './auth-shared'

export async function getAdminRole(email: string): Promise<AdminRole | null> {
  if (!email) {
    console.log('[Auth DB] getAdminRole: No email provided');
    return null;
  }
  
  try {
    const supabase = createAdminClient()
    const lowerEmail = email.toLowerCase();
    
    console.log('[Auth DB] Checking admin role for:', lowerEmail);
    
    const { data, error } = await supabase
      .from('admin_roles')
      .select('role')
      .eq('email', lowerEmail)
      .maybeSingle()
    
    if (error) {
      console.error('[Auth DB] Error fetching admin role for', lowerEmail, ':', error);
      return null;
    }
    
    if (!data) {
      console.log('[Auth DB] No admin role found for:', lowerEmail);
      return null;
    }
    
    console.log('[Auth DB] Admin role found for', lowerEmail, ':', data.role);
    return (data.role as AdminRole);
  } catch (error) {
    console.error('[Auth DB] Exception in getAdminRole for', email, ':', error);
    return null;
  }
}
