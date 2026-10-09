/**
 * Shared mapping from a `public.notifications` row to the shape the mini-app UI
 * expects.
 *
 * Why this exists: the table has `status` (`queued` | `sent` | `failed`) and a
 * `payload` jsonb, but the mini-app panels render `read` / `title` / `message`.
 * Two components previously read and wrote the table directly with the anon
 * key, which fails on two counts —
 *   1. the only RLS policy is `auth.uid() = user_id`, and mini-app clients are
 *      never Supabase-authenticated, so the select returned zero rows; and
 *   2. MiniAppContent wrote `{ read: true }`, a column that does not exist.
 * All access now goes through `/api/miniapp/notifications`, which authenticates
 * the Telegram user server-side and uses the service-role client.
 */

export interface MiniAppNotificationRow {
  id: string;
  type: string;
  payload: Record<string, unknown> | null;
  status: 'queued' | 'sent' | 'failed';
  created_at: string;
}

export interface MiniAppNotification extends MiniAppNotificationRow {
  /** `queued` means the user has not acknowledged it yet. */
  read: boolean;
  title: string;
  message: string;
}

export function notificationTitle(type: string, payload: Record<string, unknown> | null): string {
  const p = (payload || {}) as Record<string, string>;
  switch (type) {
    case 'deposit_success':
      return 'Deposit Successful';
    case 'order_status':
      return `Order ${p.status || 'update'}`;
    case 'admin_alert':
      return p.title || 'Admin Alert';
    case 'account_linked':
      return 'Account Linked';
    case 'account_unlinked':
      return 'Account Unlinked';
    default:
      return 'Notification';
  }
}

export function notificationMessage(type: string, payload: Record<string, unknown> | null): string {
  const p = (payload || {}) as Record<string, any>;
  switch (type) {
    case 'deposit_success': {
      const amount = typeof p.amount === 'number' ? p.amount.toFixed(2) : p.amount;
      return `Your deposit of ${p.currency || 'USD'} ${amount ?? ''} has been processed successfully.`;
    }
    case 'order_status':
      return `${p.service_name || 'Your order'}${p.quantity ? ` - ${p.quantity} items` : ''} - Status: ${p.status || 'updated'}`;
    case 'admin_alert':
      return p.message || 'An admin alert has been sent.';
    case 'account_linked':
    case 'account_unlinked':
      return p.detail || 'Your account sign-in methods changed.';
    default:
      return 'You have a new notification.';
  }
}

export function toClientNotification(row: MiniAppNotificationRow): MiniAppNotification {
  const payload = row.payload || null;
  return {
    ...row,
    payload,
    read: row.status !== 'queued',
    title: notificationTitle(row.type, payload),
    message: notificationMessage(row.type, payload),
  };
}
