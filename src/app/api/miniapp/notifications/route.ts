import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';
import { toClientNotification } from '@/lib/miniapp/notifications';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

/**
 * GET /api/miniapp/notifications
 *
 * The caller's Telegram identity comes from `x-telegram-init-data` (same
 * contract as every other /api/miniapp route); rows are then scoped to that
 * user server-side. The client never touches the `notifications` table, so the
 * `auth.uid() = user_id` RLS policy can stay exactly as it is.
 */
export async function GET(req: NextRequest) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
  }

  try {
    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    const user = await getOrCreateUser(adminSupabase, telegramUser);

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404, headers: NO_STORE });
    }

    const { data, error } = await adminSupabase
      .from('notifications')
      .select('id, type, payload, status, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;

    return NextResponse.json(
      (data || []).map(toClientNotification),
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('[MiniApp] Failed to load notifications:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load notifications' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/**
 * PATCH /api/miniapp/notifications
 * Body: { id: string }
 *
 * Marks one notification as read. Ownership is enforced by filtering on both
 * `id` and `user_id`, so a caller can only acknowledge their own rows.
 */
export async function PATCH(req: NextRequest) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE });
  }

  let id: unknown;
  try {
    ({ id } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400, headers: NO_STORE });
  }

  if (typeof id !== 'string' || id.length === 0) {
    return NextResponse.json({ error: 'Missing notification id' }, { status: 400, headers: NO_STORE });
  }

  try {
    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    const user = await getOrCreateUser(adminSupabase, telegramUser);

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404, headers: NO_STORE });
    }

    const { data, error } = await adminSupabase
      .from('notifications')
      .update({ status: 'sent' })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id, type, payload, status, created_at')
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      // Not found, or not owned by this user — same response either way.
      return NextResponse.json({ error: 'Notification not found' }, { status: 404, headers: NO_STORE });
    }

    return NextResponse.json(toClientNotification(data), { headers: NO_STORE });
  } catch (error) {
    console.error('[MiniApp] Failed to mark notification read:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update notification' },
      { status: 500, headers: NO_STORE }
    );
  }
}
