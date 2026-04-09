import { createClient } from '@/lib/supabase/server'
import { AdminRole } from './auth-shared'
import { getAdminRole } from './auth-db'

export * from './auth-shared'

export async function getAdminContext() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      return { user: null, email: null, role: null }
    }

    const email = user.email || null
    const role = email ? await getAdminRole(email) : null
    
    return { user, email, role }
  } catch (error) {
    console.error('[Auth] Unexpected error in getAdminContext:', error)
    return { user: null, email: null, role: null }
  }
}
