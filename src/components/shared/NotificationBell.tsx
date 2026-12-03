'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Bell, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { NotificationItem, CrAvatar } from '@/types/database';

interface NotificationBellProps {
  userId: string;
  classId: string | null;
}

export function NotificationBell({ userId, classId }: NotificationBellProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [crAvatars, setCrAvatars] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const { data: notifs } = await supabase
      .from('notifications')
      .select('*')
      .eq('recipient_id', userId)
      .order('created_at', { ascending: false })
      .limit(15);

    if (notifs) setNotifications(notifs as NotificationItem[]);

    if (classId) {
      const { data: avatars } = await supabase
        .from('cr_avatars')
        .select('cr_id, public_url')
        .eq('class_id', classId);
      if (avatars) {
        const map: Record<string, string> = {};
        (avatars as Pick<CrAvatar, 'cr_id' | 'public_url'>[]).forEach((a) => {
          map[a.cr_id] = a.public_url;
        });
        setCrAvatars(map);
      }
    }
  }, [userId, classId]);

  useEffect(() => {
    loadData();
    const supabase = createClient();
    const channel = supabase
      .channel(`notif-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, loadData]);

  const unreadList = notifications.filter((n) => !n.is_read);
  const unreadCount = unreadList.length;

  // Find latest unread CR notification that has a custom Admin-uploaded CR avatar
  const latestUnreadWithAvatar = unreadList.find(
    (n) => n.sender_id && crAvatars[n.sender_id]
  );
  const floatingAvatarUrl = latestUnreadWithAvatar?.sender_id
    ? crAvatars[latestUnreadWithAvatar.sender_id]
    : null;

  const markAsRead = async (id: string) => {
    const supabase = createClient();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('recipient_id', userId);
  };

  return (
    <div className="relative flex items-center gap-1.5">
      {/* Custom CR Floating Transparent PNG Avatar beside the bell while unread */}
      {floatingAvatarUrl && (
        <div
          className="pointer-events-none select-none flex items-center transition-opacity duration-300"
          title="Unread message from your Class Representative"
        >
          <img
            src={floatingAvatarUrl}
            alt="CR notification avatar"
            className="w-7 h-7 object-contain animate-cr-float drop-shadow-sm"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-sidebar transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-danger text-white text-[10px] font-semibold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-40 w-80 sm:w-96 rounded-xl bg-brand-surface border border-brand-border shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-brand-border">
            <span className="text-sm font-semibold text-brand-text">
              Notifications ({unreadCount} unread)
            </span>
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-brand-accent hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-brand-border">
            {notifications.length === 0 ? (
              <p className="text-xs text-brand-muted p-6 text-center">
                No notifications yet.
              </p>
            ) : (
              notifications.slice(0, 6).map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.is_read && markAsRead(n.id)}
                  className={`px-4 py-3 text-left transition-colors cursor-pointer ${
                    n.is_read
                      ? 'bg-brand-surface opacity-75'
                      : 'bg-brand-sidebar/60 hover:bg-brand-sidebar'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-brand-text">{n.title}</p>
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markAsRead(n.id);
                        }}
                        className="text-brand-accent hover:opacity-80 shrink-0"
                        title="Mark as read"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-brand-muted mt-0.5 line-clamp-2">{n.message}</p>
                  <p className="text-[10px] text-brand-muted mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
