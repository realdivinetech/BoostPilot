'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getAdminContext, AdminRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

export async function addRole(formData: FormData) {
  const { role: currentRole } = await getAdminContext()
  if (currentRole !== 'owner') {
    throw new Error('Unauthorized')
  }
  const email = String(formData.get('email') || '').trim().toLowerCase()
  const role = String(formData.get('role') || '').trim() as AdminRole
  const password = String(formData.get('password') || '')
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

  if (password) {
    const admin = createAdminClient()
    const { error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    } as any)
    if (createErr && !String(createErr.message || '').includes('already registered')) {
      throw new Error(createErr.message)
    }
  }
  revalidatePath('/admin/roles')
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
  revalidatePath('/admin/roles')
}

export async function updateSelfPassword(formData: FormData) {
  const { user } = await getAdminContext()
  if (!user) {
    throw new Error('Unauthorized')
  }
  const newPassword = String(formData.get('new_password') || '')
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters')
  }
  const supabase = createClient()
  const { error } = await supabase.auth.updateUser({ password: newPassword } as any)
  if (error) {
    throw new Error(error.message)
  }
  revalidatePath('/admin/roles')
}

export async function updatePasswordByEmail(formData: FormData) {
  const { role: currentRole } = await getAdminContext()
  if (currentRole !== 'owner') {
    throw new Error('Unauthorized')
  }
  const email = String(formData.get('email') || '').trim().toLowerCase()
  const newPassword = String(formData.get('new_password') || '')
  if (!email || !newPassword || newPassword.length < 6) {
    throw new Error('Missing email or password (min 6 chars)')
  }
  const admin = createAdminClient()
  let page = 1
  const perPage = 200
  let userId: string | null = null
  while (page < 20 && !userId) {
    const { data, error } = await (admin as any).auth.admin.listUsers({ page, perPage })
    if (error) throw new Error(error.message)
    const users = (data?.users || []) as Array<any>
    const found = users.find((u) => String(u?.email || '').toLowerCase() === email)
    if (found) {
      userId = found.id
      break
    }
    if (users.length < perPage) break
    page++
  }
  if (!userId) {
    throw new Error('User not found in Auth')
  }
  const { error: updErr } = await (admin as any).auth.admin.updateUserById(userId, { password: newPassword })
  if (updErr) {
    throw new Error(updErr.message)
  }
  revalidatePath('/roles')
}
