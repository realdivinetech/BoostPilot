'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getAdminContext, AdminRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const VALID_ADMIN_ROLES: AdminRole[] = ['owner', 'admin', 'moderator'];

function validateEmail(email: string): string {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const trimmedEmail = String(email).trim().toLowerCase();
  if (!emailRegex.test(trimmedEmail)) {
    throw new Error('Invalid email format');
  }
  if (trimmedEmail.length > 255) {
    throw new Error('Email too long');
  }
  return trimmedEmail;
}

function validateRole(role: any): AdminRole {
  const trimmedRole = String(role).trim().toLowerCase();
  if (!VALID_ADMIN_ROLES.includes(trimmedRole as AdminRole)) {
    throw new Error(`Invalid role. Must be one of: ${VALID_ADMIN_ROLES.join(', ')}`);
  }
  return trimmedRole as AdminRole;
}

function validatePassword(password: string): string {
  const pass = String(password).trim();
  if (pass.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }
  if (pass.length > 128) {
    throw new Error('Password too long');
  }
  // Require mix of uppercase, lowercase, and numbers
  if (!/[A-Z]/.test(pass) || !/[a-z]/.test(pass) || !/[0-9]/.test(pass)) {
    throw new Error('Password must contain uppercase, lowercase, and numbers');
  }
  return pass;
}

export async function addRole(formData: FormData) {
  const { role: currentRole } = await getAdminContext()
  if (currentRole !== 'owner') {
    throw new Error('Unauthorized')
  }
  
  const email = validateEmail(String(formData.get('email') || ''));
  const role = validateRole(String(formData.get('role') || ''));
  const password = String(formData.get('password') || '').trim();

  // Single-owner rule: the owner seat is already taken and can never be
  // assigned to anyone else (the UI hides the option; this guards the action).
  if (role === 'owner') {
    throw new Error('Only one owner is allowed — the owner role cannot be assigned to another account');
  }

  const admin = createAdminClient();
  
  // Check if user already exists
  const { data: existing } = await admin
    .from('admin_roles')
    .select('email')
    .eq('email', email)
    .single();
  
  if (existing) {
    throw new Error('Admin user already exists with this email');
  }
  
  const { error } = await admin
    .from('admin_roles')
    .insert({ email, role });
  if (error) {
    throw new Error(error.message)
  }

  if (password) {
    // Validate password strength before sending to Auth
    const validatedPassword = validatePassword(password);
    
    const { error: createErr } = await admin.auth.admin.createUser({
      email,
      password: validatedPassword,
      email_confirm: true,
    } as any)
    if (createErr && !String(createErr.message || '').includes('already registered')) {
      // Rollback admin_roles insertion if auth user creation failed
      await admin.from('admin_roles').delete().eq('email', email);
      throw new Error(createErr.message)
    }
  }
  revalidatePath('/admin/roles')
}

export async function removeRole(formData: FormData) {
  const { role: currentRole, email: selfEmail } = await getAdminContext()
  if (currentRole !== 'owner') {
    throw new Error('Unauthorized')
  }
  
  const email = validateEmail(String(formData.get('email') || ''));

  // Lockout guards: the owner seat must survive (single-owner rule) and an
  // admin can never remove the account they are signed in as.
  const admin = createAdminClient()
  const { data: target, error: lookupErr } = await admin
    .from('admin_roles')
    .select('role')
    .eq('email', email)
    .single()
  if (lookupErr) {
    throw new Error('Admin user not found')
  }
  if (target.role === 'owner') {
    throw new Error('The owner account cannot be deleted')
  }
  if (selfEmail && email === String(selfEmail).toLowerCase()) {
    throw new Error('You cannot delete your own account')
  }

  const { error } = await admin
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
  
  const newPassword = validatePassword(String(formData.get('new_password') || ''));
  
  const supabase = await createClient()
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
  
  const email = validateEmail(String(formData.get('email') || ''));
  const newPassword = validatePassword(String(formData.get('new_password') || ''));
  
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
  revalidatePath('/admin/roles')
}
