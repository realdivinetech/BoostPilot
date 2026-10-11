import { createAdminClient } from '@/lib/supabase/admin'
import { AdminRole } from './auth-shared'

export async function getAdminRole(email: string): Promise<AdminRole | null> {
  if (!email) {
    return null;
  }
  
  try {
    const supabase = createAdminClient()
    const lowerEmail = email.toLowerCase();
    
    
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
      return null;
    }
    
    return (data.role as AdminRole);
  } catch (error) {
    console.error('[Auth DB] Exception in getAdminRole for', email, ':', error);
    return null;
  }
}
