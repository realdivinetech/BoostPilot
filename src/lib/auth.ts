import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export type AdminRole = 'owner' | 'admin' | 'moderator' | 'support' | 'finance' | 'analyst' | 'viewer'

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

export function canViewProviders(role: AdminRole | null) {
  return role === 'owner' || role === 'admin'
}

export function canEditProviders(role: AdminRole | null) {
  return role === 'owner' || role === 'admin'
}

export function canViewDashboardStats(role: AdminRole | null) {
  return role === 'owner' || role === 'admin' || role === 'analyst'
}

export function canViewDeposits(role: AdminRole | null) {
  return role === 'owner' || role === 'admin' || role === 'finance' || role === 'moderator' || role === 'support'
}

export function canManageServices(role: AdminRole | null) {
  return role === 'owner' || role === 'admin'
}

export function canManagePromotions(role: AdminRole | null) {
  return role === 'owner' || role === 'admin'
}

export function canViewNotifications(role: AdminRole | null) {
  return role === 'owner' || role === 'admin'
}

export function canViewOrders(role: AdminRole | null) {
  return role !== null && role !== 'viewer'
}

export function canViewUsers(role: AdminRole | null) {
  return role !== null && role !== 'viewer'
}

export function canEditUsers(role: AdminRole | null) {
  return role === 'owner' || role === 'admin'
}

export function canViewTickets(role: AdminRole | null) {
  return role !== null && role !== 'viewer'
}

export function canAccess(role: AdminRole | null, section: string) {
  switch (section) {
    case 'providers': return canViewProviders(role)
    case 'services': return canManageServices(role)
    case 'promotions': return canManagePromotions(role)
    case 'notifications': return canViewNotifications(role)
    case 'fx': return role === 'owner' || role === 'admin'
    case 'deposits': return canViewDeposits(role)
    case 'orders': return canViewOrders(role)
    case 'users': return canViewUsers(role)
    case 'tickets': return canViewTickets(role)
    case 'dashboard': return canViewDashboardStats(role)
    default: return role !== null
  }
}
