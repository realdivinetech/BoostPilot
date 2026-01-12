import { createClient } from '@/lib/supabase/server'
import { AdminRole } from './auth-shared'

export async function getAdminRole(email: string): Promise<AdminRole | null> {
  try {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('admin_roles')
      .select('role')
      .eq('email', email.toLowerCase())
      .maybeSingle()
    
    if (error) {
      // RLS policy denied access OR record not found - both mean not an admin
      if (error.code === 'PGRST301') {
        // Policy violation - user is not an admin
        console.log('[Auth DB] User not admin (RLS denied):', email)
        return null
      }
      
      if (error.code === 'PGRST116') {
        // No rows found - user is not an admin
        console.log('[Auth DB] User not admin (no record):', email)
        return null
      }
      
      // Unexpected error - log it
      console.error('[Auth DB] Unexpected error fetching admin role:', error)
      throw error
    }
    
    return (data?.role as AdminRole) || null
  } catch (error) {
    console.error('[Auth DB] Exception in getAdminRole:', error)
    // On unexpected errors, fail secure - return null (not admin)
    return null
  }
}
