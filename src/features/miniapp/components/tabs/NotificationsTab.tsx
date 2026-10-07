'use client';

import React, { useState, useEffect } from 'react';
import { Bell, Check, Clock, CheckCircle, AlertCircle, DollarSign } from 'lucide-react';
import { Skeleton } from "@/components/ui/skeleton";
import { MiniAppNotification } from '@/lib/miniapp/notifications';

interface Notification extends MiniAppNotification {}

interface NotificationsTabProps {
  triggerHaptic?: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'deposit_success':
      return <DollarSign className="w-5 h-5 text-green-500" />;
    case 'order_status':
      return <CheckCircle className="w-5 h-5 text-blue-500" />;
    case 'admin_alert':
      return <AlertCircle className="w-5 h-5 text-orange-500" />;
    default:
      return <Bell className="w-5 h-5 text-gray-500" />;
  }
};

const getNotificationTitle = (type: string, payload: any) => {
  switch (type) {
    case 'deposit_success':
      return 'Deposit Successful';
    case 'order_status':
      return `Order ${payload.status}`;
    case 'admin_alert':
      return payload.title || 'Admin Alert';
    default:
      return 'Notification';
  }
};

const getNotificationMessage = (type: string, payload: any) => {
  switch (type) {
    case 'deposit_success':
      return `Your deposit of ${payload.currency} ${payload.amount?.toFixed(2)} has been processed successfully.`;
    case 'order_status':
      return `${payload.service_name} - ${payload.quantity} items - Status: ${payload.status}`;
    case 'admin_alert':
      return payload.message || 'An admin alert has been sent.';
    default:
      return 'You have a new notification.';
  }
};

const formatTime = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
};

export function NotificationsTab({ triggerHaptic }: NotificationsTabProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingRead, setMarkingRead] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Served by /api/miniapp/notifications, which scopes rows to the caller's
    // Telegram identity server-side. Querying `notifications` directly from
    // the browser returns nothing (RLS is `auth.uid() = user_id` and mini-app
    // clients have no Supabase session).
    fetch('/api/miniapp/notifications', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = await res.json();
        if (!cancelled) setNotifications(Array.isArray(rows) ? rows : []);
      })
      .catch((error) => {
        if (!cancelled) console.error('Error fetching notifications:', error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const markAsRead = async (notificationId: string) => {
    const originalNotifications = [...notifications];
    
    // Optimistic update
    setNotifications(prev =>
      prev.map(n =>
        n.id === notificationId ? { ...n, status: 'sent', read: true } : n
      )
    );
    setMarkingRead(notificationId);

    try {
      const res = await fetch('/api/miniapp/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notificationId }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      triggerHaptic?.('light');
    } catch (error) {
      console.error('Error marking notification as read:', error);
      // Rollback on error
      setNotifications(originalNotifications);
      triggerHaptic?.('error');
    } finally {
      setMarkingRead(null);
    }
  };

  const unreadCount = notifications.filter(n => n.status === 'queued').length;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 mb-6">
          <Bell className="w-6 h-6" />
          <h2 className="text-xl font-semibold">Notifications</h2>
        </div>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex gap-3 p-4 border rounded-lg">
            <Skeleton className="w-5 h-5 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="w-16 h-6" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-6">
        <div className="relative">
          <Bell className="w-6 h-6" />
          {unreadCount > 0 && (
            <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </div>
        <h2 className="text-xl font-semibold">Notifications</h2>
        {unreadCount > 0 && (
          <span className="text-sm text-muted-foreground">
            ({unreadCount} unread)
          </span>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="text-center py-12">
          <Bell className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">No notifications yet</h3>
          <p className="text-muted-foreground">
            You&apos;ll see your deposit confirmations and order updates here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={`flex gap-3 p-4 border rounded-lg transition-colors ${
                notification.status === 'queued'
                  ? 'bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800'
                  : 'bg-card'
              }`}
            >
              {getNotificationIcon(notification.type)}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-sm">
                      {getNotificationTitle(notification.type, notification.payload)}
                    </h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      {getNotificationMessage(notification.type, notification.payload)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {formatTime(notification.created_at)}
                    </p>
                  </div>
                  {notification.status === 'queued' && (
                    <button
                      onClick={() => markAsRead(notification.id)}
                      disabled={markingRead === notification.id}
                      className="flex items-center gap-1 px-2 py-1 text-xs bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-md transition-colors disabled:opacity-50"
                    >
                      {markingRead === notification.id ? (
                        <Clock className="w-3 h-3" />
                      ) : (
                        <Check className="w-3 h-3" />
                      )}
                      {markingRead === notification.id ? 'Marking...' : 'Mark Read'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}