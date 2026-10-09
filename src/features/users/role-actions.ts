'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getAdminContext, AdminRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

// Assignable roles. 'owner' is deliberately absent: the single Owner account
// already exists and must never be duplicated.
const VALID_ADMIN_ROLES: AdminRole[] = ['admin', 'moderator', 'support', 'finance', 'analyst', 'viewer'];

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
  if (trimmedRole === 'owner') {
    throw new Error('There can only be one Owner. It already exists and cannot be assigned.');
  }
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
  const { email: currentEmail, role: currentRole } = await getAdminContext()
  if (currentRole !== 'owner') {
    throw new Error('Unauthorized')
  }
  
  const email = validateEmail(String(formData.get('email') || ''));
  
  const admin = createAdminClient()

  // Lockout protection: the Owner row can never be deleted (single-owner
  // rule), and nobody may delete their own role.
  const { data: target, error: targetErr } = await admin
    .from('admin_roles')
    .select('role')
    .eq('email', email)
    .single()
  if (targetErr || !target) {
    throw new Error('Admin role not found')
  }
  if (target.role === 'owner') {
    throw new Error('The Owner role cannot be deleted')
  }
  if (currentEmail && email === currentEmail.toLowerCase()) {
    throw new Error('You cannot delete your own role')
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
