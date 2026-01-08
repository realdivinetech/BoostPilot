import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { AdminRole } from './auth-shared'

export * from './auth-shared'

export async function getAdminContext() {
  try {
    const supabase = createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return { user: null, email: null, role: null }
    }

    let role: AdminRole | null = null
    let email = user.email || null
    
    if (email) {
      const adminClient = createAdminClient()
      const { data, error: roleError } = await adminClient
        .from('admin_roles')
        .select('role')
        .eq('email', email.toLowerCase())
        .maybeSingle()
      
      if (roleError) {
        console.error('[Auth] Error fetching admin role:', roleError)
      } else {
        role = (data?.role as AdminRole) || null
      }
    }
    
    return { user, email, role }
  } catch (error) {
    console.error('[Auth] Unexpected error in getAdminContext:', error)
    return { user: null, email: null, role: null }
  }
}
