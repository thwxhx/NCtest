'use client';

import React, { useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button } from '@/components/ui/Primitives';
import type { NotificationItem, Profile } from '@/types/database';

export function NotificationsPageClient({
  profile,
  initialNotifications,
}: {
  profile: Profile;
  initialNotifications: NotificationItem[];
}) {
  const [items, setItems] = useState<NotificationItem[]>(initialNotifications);

  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('recipient_id', profile.id);
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', profile.id)
      .eq('is_read', false);
  };

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <AppShell profile={profile}>
      <div className="space-y-5 max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-brand-text">Notifications</h1>
            <p className="text-xs text-brand-muted mt-0.5">
              {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button size="sm" variant="secondary" onClick={markAllRead}>
              <CheckCheck className="w-3.5 h-3.5" /> Mark all read
            </Button>
          )}
        </div>

        <div className="rounded-xl border border-brand-border bg-brand-surface divide-y divide-brand-border">
          {items.length === 0 ? (
            <p className="text-sm text-brand-muted py-12 text-center">
              You have no notifications yet.
            </p>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-3 ${
                  n.is_read ? 'opacity-75' : 'bg-brand-sidebar/50'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-brand-sidebar flex items-center justify-center shrink-0 mt-0.5">
                    <Bell className="w-4 h-4 text-brand-accent" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-brand-text">{n.title}</p>
                      <Badge
                        tone={
                          n.priority === 'Urgent'
                            ? 'danger'
                            : n.priority === 'Important'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {n.priority}
                      </Badge>
                    </div>
                    <p className="text-sm text-brand-muted mt-1">{n.message}</p>
                    <p className="text-[11px] text-brand-muted mt-1.5">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="p-1.5 rounded-lg text-brand-accent hover:bg-brand-nav-active shrink-0"
                    title="Mark as read"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
