'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { getAdminContext, AdminRole } from '@/utils/auth'

export async function addRole(formData: FormData) {
  const { role: currentRole } = await getAdminContext()
  if (currentRole !== 'owner') {
    throw new Error('Unauthorized')
  }
  const email = String(formData.get('email') || '').trim().toLowerCase()
  const role = String(formData.get('role') || '').trim() as AdminRole
  if (!email || !role) {
    throw new Error('Missing email or role')
  }
  const supabase = createClient()
  const { error } = await supabase
    .from('admin_roles')
    .upsert({ email, role }, { onConflict: 'email' })
  if (error) {
    throw new Error(error.message)
  }
  revalidatePath('/roles')
}

export async function removeRole(formData: FormData) {
  const { role: currentRole } = await getAdminContext()
  if (currentRole !== 'owner') {
    throw new Error('Unauthorized')
  }
  const email = String(formData.get('email') || '').trim().toLowerCase()
  if (!email) {
    throw new Error('Missing email')
  }
  const supabase = createClient()
  const { error } = await supabase
    .from('admin_roles')
    .delete()
    .eq('email', email)
  if (error) {
    throw new Error(error.message)
  }
  revalidatePath('/roles')
}

