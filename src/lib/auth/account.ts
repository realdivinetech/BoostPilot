import { createHash, randomBytes } from 'crypto';

/**
 * Shared helpers for the unified end-user account system
 * (website email login + Telegram linking).
 */

export function validateAccountEmail(email: string): string {
  const trimmed = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    throw new Error('Enter a valid email address');
  }
  if (trimmed.length > 255) throw new Error('Email too long');
  return trimmed;
}

export function validateAccountPassword(password: string): string {
  const pass = String(password || '');
  if (pass.length < 8) throw new Error('Password must be at least 8 characters');
  if (pass.length > 128) throw new Error('Password too long');
  if (!/[A-Z]/.test(pass) || !/[a-z]/.test(pass) || !/[0-9]/.test(pass)) {
    throw new Error('Password must contain uppercase, lowercase and numbers');
  }
  return pass;
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '');
}

export function randomReferralCode(): string {
  return randomBytes(6).toString('hex');
}

/** Fields of a users row that are safe to return to the owner. */
export function safeAccountUser(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email || null,
    email_verified: !!row.email_verified,
    telegram_id: row.telegram_id ?? null,
    username: row.username || null,
    first_name: row.first_name || null,
    last_name: row.last_name || null,
    photo_url: row.photo_url || null,
    linked_telegram_at: row.telegram_linked_at || null,
    linked_email_at: row.email_linked_at || null,
    is_blocked: !!row.is_blocked,
    created_at: row.created_at,
  };
}

/** Derive a human-readable first name from an email local-part. */
export function nameFromEmail(email: string): string {
  const local = String(email || '').split('@')[0] || '';
  const cleaned = local.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export type ResolveAccountInput = {
  authUserId: string;
  email: string;
  emailVerified: boolean;
  firstName?: string | null;
  lastName?: string | null;
  /** users-row id from an unverified email-link flow (metadata pending_link_user_id). */
  pendingLinkId?: string | null;
};

/** Escape LIKE metacharacters so .ilike matches the email literally. */
export function escapeLike(value: string): string {
  return value.replace(/([%_\\])/g, '\\$1');
}

/** Best-effort: strip pending_link_user_id from the auth user's metadata. */
async function clearPendingLinkMeta(admin: any, authUserId: string) {
  try {
    const { data } = await admin.auth.admin.getUserById(authUserId);
    const meta = data?.user?.user_metadata || {};
    if (meta.pending_link_user_id) {
      const cleaned = { ...meta };
      delete cleaned.pending_link_user_id;
      await admin.auth.admin.updateUserById(authUserId, { user_metadata: cleaned });
    }
  } catch {
    // Metadata cleanup is cosmetic; the attach already succeeded.
  }
}

/**
 * Maps an auth.users identity onto exactly one public.users row:
 *   1. by auth_user_id (linked already; also applies a newly-verified email)
 *   2. by pendingLinkId (email-link flow stored the target row in metadata)
 *   3. by email (row created earlier, credential attached now)
 *   4. by auth metadata pending_link_user_id (link verified in another browser)
 *   5. brand new email-only row
 * Throws Error('account_conflict') when the email is owned by a
 * different, already-linked account.
 */
export async function resolveAccountRow(admin: any, input: ResolveAccountInput) {
  const email = input.email.toLowerCase();

  const byAuth = await admin
    .from('users')
    .select('*')
    .eq('auth_user_id', input.authUserId)
    .maybeSingle();
  if (byAuth.error) throw new Error('lookup_failed');
  if (byAuth.data) {
    // A mailbox that verified after being linked must flip to verified,
    // otherwise unlink stays blocked forever.
    if (input.emailVerified && !byAuth.data.email_verified) {
      const { data: verifiedRow, error } = await admin
        .from('users')
        .update({ email_verified: true, email_linked_at: byAuth.data.email_linked_at || new Date().toISOString() })
        .eq('id', byAuth.data.id)
        .select()
        .single();
      if (!error && verifiedRow) return verifiedRow;
    }
    return byAuth.data;
  }

  // Email-link flow: attach to the exact row the Telegram user chose,
  // never to whatever currently holds the address.
  if (input.pendingLinkId) {
    const byPending = await admin
      .from('users')
      .select('*')
      .eq('id', input.pendingLinkId)
      .maybeSingle();
    if (byPending.error) throw new Error('lookup_failed');
    if (byPending.data) {
      if (byPending.data.auth_user_id && byPending.data.auth_user_id !== input.authUserId) {
        throw new Error('account_conflict');
      }
      if (!byPending.data.auth_user_id) {
        const { data: updated, error } = await admin
          .from('users')
          .update({
            email,
            auth_user_id: input.authUserId,
            email_verified: input.emailVerified,
            email_linked_at: new Date().toISOString(),
          })
          .eq('id', byPending.data.id)
          .is('auth_user_id', null)
          .select()
          .single();
        if (error) throw new Error('update_failed');
        await clearPendingLinkMeta(admin, input.authUserId);
        return updated;
      }
    }
  }

  const byEmail = await admin
    .from('users')
    .select('*')
    .ilike('email', escapeLike(email))
    .maybeSingle();
  if (byEmail.error) throw new Error('lookup_failed');

  if (byEmail.data) {
    if (byEmail.data.auth_user_id && byEmail.data.auth_user_id !== input.authUserId) {
      throw new Error('account_conflict');
    }
    const { data: updated, error } = await admin
      .from('users')
      .update({
        auth_user_id: input.authUserId,
        email_verified: input.emailVerified,
        email_linked_at: new Date().toISOString(),
        first_name: byEmail.data.first_name || input.firstName || nameFromEmail(email),
        last_name: byEmail.data.last_name || input.lastName || null,
      })
      .eq('id', byEmail.data.id)
      .select()
      .single();
    if (error) throw new Error('update_failed');
    return updated;
  }

  // Last chance before creating a fresh row: the auth user may carry a
  // pending_link_user_id from the email-link flow (verified in another
  // browser, so the callback never attached it).
  if (!input.pendingLinkId) {
    try {
      const { data: authMeta } = await admin.auth.admin.getUserById(input.authUserId);
      const pendingId = (authMeta?.user?.user_metadata as any)?.pending_link_user_id;
      if (pendingId && typeof pendingId === 'string') {
        return await resolveAccountRow(admin, { ...input, pendingLinkId: pendingId });
      }
    } catch {
      // Fall through to creating a new row.
    }
  }

  const { data: created, error } = await admin
    .from('users')
    .insert({
      telegram_id: null,
      email,
      auth_user_id: input.authUserId,
      email_verified: input.emailVerified,
      email_linked_at: input.emailVerified ? new Date().toISOString() : null,
      first_name: input.firstName || nameFromEmail(email),
      last_name: input.lastName || null,
      username: '',
      referral_code: randomReferralCode(),
      currency: 'USD',
      last_seen: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw new Error('create_failed');
  return created;
}
